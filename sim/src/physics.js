/**
 * RAKDA Ltd. (Group A-10) — 2045 Circular Urban Digital Twin
 * Pure deterministic physics, thermal, hydrological, optical, and financial engine.
 * Grounded strictly in Final Report (RAKDA-USCI.docx, 27 Nov 2026) & SPEC.md.
 * ZERO DOM or Three.js dependencies.
 */

export const CONSTANTS = Object.freeze({
  DISTRICT: Object.freeze({
    AREA_HA: 180.0,
    RESIDENTS: 20000,
    HOMES: 7500,
    HOMES_UPPER_CHECK: 8000,
    BUILDINGS: 3095,
    RESIDENTIAL_HA: 90.0,
    DENSITY_DPH: 83.3,
    GROSS_DENSITY_RES_HA: 111,
    ROADS_HA: 36.0,
    PARKS_HA: 25.0,
    SCHOOLS_HA: 15.0,
    SCHOOLS_REQUIRED_HA: 15.54,
    RETAIL_CIVIC_HA: 14.0,
    COMMERCIAL_HA: 9.0,
    ENERGY_CENTRE_HA: 5.0,
    APARTMENT_SHARE_PCT: 60,
    HOUSING: Object.freeze({
      detached: Object.freeze({ label: 'Detached (2–3 fl.)', units: 900, buildings: 900, ha: 22.5, residents: 3200 }),
      townhouses: Object.freeze({ label: 'Townhouses (2–3 fl.)', units: 2100, buildings: 2100, ha: 30.0, residents: 6800 }),
      lowRise: Object.freeze({ label: 'Low-rise apts (3–4 fl.)', units: 1200, blocks: 40, ha: 12.0, residents: 3000 }),
      midRise: Object.freeze({ label: 'Mid-rise apts (5–7 fl.)', units: 3300, blocks: 55, ha: 22.0, residents: 7000 }),
    }),
  }),

  DC: Object.freeze({
    VAULT_COUNT: 5,
    VAULT_CAPACITY_MW: 2.0,
    TOTAL_IT_CAPACITY_MW: 10.0,
    VAULT_FOOTPRINT_M2: 400,
    VAULT_WIDTH_M: 25,
    VAULT_LENGTH_M: 16,
    VAULT_HEIGHT_M: 6,
    VAULT_TOTAL_FOOTPRINT_M2: 2000,
    VAULT_DEPTH_MIN_M: 8,
    VAULT_DEPTH_MAX_M: 12,
    RACKS_PER_VAULT: 8,
    TOTAL_RACKS: 40,
    RACK_POWER_KW: 250,
    DC_BUS_VOLTAGE_V: 800,
    HOURS_PER_YEAR: 8760,
    PUE: 1.015,
    COUNTERFACTUAL_PUE: 1.56,
    ANNUAL_GROSS_MWH: 88914,
    ANNUAL_NET_GRID_MWH: 77958,
    PV_PEAK_MW: 12.0,
    PV_ANNUAL_MWH: 10956,
    BESS_POWER_MW: 8.0,
    BESS_ENERGY_MWH: 32.0,
    BUFFER_PER_VAULT_M3: 43.0,
    BUFFER_TOTAL_M3: 215.0,
    BUFFER_DT_K: 10.0,
    BUFFER_CARRY_MIN: 15,
    WATER_MIST_DB_MAX: 110,
    VAULT_ZONE_WEIGHTS: Object.freeze([0.24, 0.22, 0.20, 0.18, 0.16]),
  }),

  THERMAL: Object.freeze({
    PRIMARY_TEMP_C: 75,
    PRIMARY_INLET_C: 50,
    PRIMARY_DT_K: 25,
    PRIMARY_GROSS_SHARE: 0.80,
    PRIMARY_NOMINAL_GROSS_LS: 76.5,
    PRIMARY_NOMINAL_GROSS_LMIN: 4590,
    SECONDARY_TEMP_C: 45,
    SECONDARY_PREHEAT_C: 42,
    SECONDARY_DT_K: 15,
    SECONDARY_GROSS_SHARE: 0.20,
    SECONDARY_NOMINAL_GROSS_LS: 32.0,
    SECONDARY_NOMINAL_GROSS_LMIN: 1920,
    NETWORK_SUPPLY_TEMP_C: 70,
    NETWORK_RETURN_TEMP_C: 35,
    GROUND_TEMP_C: 10,
    PIPE_R_MK_W: 6.53,
    RING_LENGTH_KM: 30.0,
    RING_LOSS_W_PER_M: 13.0,
    RING_LOSS_MW: 0.39,
    RING_LOSS_MWH_YR: 3421,
    RING_LOSS_PCT: 9.1,
    PRIMARY_PUMPING_KW: 21.9,
    PRIMARY_PUMPING_MWH_YR: 191,
    NETWORK_PUMPING_MWH_YR: 68,
    TOTAL_PUMPING_MWH_YR: 259,
    TOTAL_PUMPING_KW_AVG: 29.6,
    ANNUAL_SPACE_HEAT_MWH: 11250,
    ANNUAL_DHW_MWH: 26362,
    ANNUAL_DISTRICT_DEMAND_MWH: 37612,
    ANNUAL_DISTRICT_DEMAND_EXACT_MWH: 37612,
    ANNUAL_DEMAND_WITH_LOSS_MWH: 41033,
    ANNUAL_8000_HOMES_DEMAND_MWH: 40120,
    DESIGN_DAY_TEMP_C: -3.0,
    COLD_SNAP_PEAK_MW: 9.52,
    COLD_SNAP_PEAK_WITH_LOSS_MW: 9.91,
    DHW_BASELOAD_MW: 3.01,
    SUMMER_DHW_BASELINE_MW: 3.01,
    WINTER_AVG_DEMAND_MW: 5.61,
    BALANCE_TEMP_C: 12.0,
    HDD_12: 1213,
    SPACE_HEAT_SLOPE_MW_PER_K: (9.52 - 3.01) / (12.0 - (-3.0)),
    BREAKEVEN_UTIL_PCT: 47.8,
    BREAKEVEN_UTIL_80_PCT: 58.6,
    THERMAL_STORE_M3: 2500,
    THERMAL_STORE_DT_K: 35,
    THERMAL_STORE_GROSS_MWH: 101.6,
    THERMAL_STORE_MWH: 91.4,
    THERMAL_STORE_CARRY_H: 15,
    PEAK_RESILIENCE_H: 48,
    HTHP_MAX_MW_TH: 8.0,
    HTHP_BACKUP_COP: 2.5,
    HTHP_SCENARIO_B_MW_TH: 8.5,
    HTHP_COP_MIN: 4.0,
    HTHP_COP_MAX: 6.0,
    HTHP_COP_CARNOT: 9.95,
    HTHP_SCENARIO_B_LCOH_ADD_EUR_MWH: 33,
    SUMMER_SURPLUS_MWH_TH: 44816,
    SUMMER_SURPLUS_75C_MWH_TH: 35852,
    DIRECT_HEAT_PRICE_EUR_MWH: 95,
    ORC_MAX_KW_E: 400,
    ORC_ETA_CARNOT_PCT: 17.2,
    ORC_ETA_MIN: 0.072,
    ORC_ETA_MAX: 0.083,
    ORC_ETA_NOMINAL: 0.078,
    ORC_ANNUAL_MIN_MWH: 2595,
    ORC_ANNUAL_MAX_MWH: 2966,
    ORC_VALUE_EUR_MWH: 10,
  }),

  HYDROLOGY: Object.freeze({
    DUBLIN_RAINFALL_MM_YR: 772.5,
    RUNOFF_COEFF: 0.80,
    FILTRATION_EFF: 0.90,
    CATCHMENT_M2: 100000,
    ANNUAL_RAIN_YIELD_M3: 55620,
    DAILY_RAIN_YIELD_M3: 152,
    CISTERN_CAPACITY_M3: 10000,
    SEASONAL_SWING_M3: 3318,
    MIN_RESERVE_M3: 6700,
    DROUGHT_RESERVE_DAYS: 44,
    DAILY_WATER_DEMAND_M3: 6700 / 44,
    UPW_MAKEUP_MAX_M3_YR: 3265,
    AVOIDED_POTABLE_MIN_M3_YR: 157680,
    AVOIDED_POTABLE_MAX_M3_YR: 175200,
    AVOIDED_POTABLE_WATER_M3_YR: 166440,
    UF_KWH_M3_MAX: 0.1,
    MCDI_KWH_M3: 0.234,
    ULTRAPURE_CONDUCTIVITY_MAX_US_CM: 1.0,
    ULTRAPURE_RESISTIVITY_RANGE_MOHM: '1–18.2 MΩ·cm',
    WATER_GRADE_UPW: 'Grade A',
    WATER_GRADE_DOMESTIC: 'Grade B',
    WATER_GRADE_IRRIGATION: 'Grade C',
  }),

  OPTICAL: Object.freeze({
    RING_KM: 3.0,
    INTER_VAULT_HOP_KM: 1.0,
    INTER_VAULT_RTT_US: 8.16,
    INTER_VAULT_JITTER_US: 1.2,
    VAULT_ACCESS_KM: 0.25,
    LOCAL_NET_RTT_US: 3.17,
    LOCAL_FIXED_FIBRE_E2E_US: 48.2,
    LOCAL_E2E_RTT_US: 143.2,
    LOCAL_E2E_JITTER_US: 2.5,
    CLOUD_DISTANCE_KM: 75,
    CLOUD_NET_RTT_US: 3135,
    CLOUD_TRANSPORT_RTT_MS: 7.64,
    CLOUD_FIXED_FIBRE_RTT_MS: 6.34,
    LOCAL_BREAKOUT_PCT: 87.34,
    TRAFFIC_TOTAL_TBPS: 20.0,
    TRAFFIC_LOCAL_TBPS: 17.47,
    RING_SWITCHING_KW: 0.87,
    RING_SWITCHING_MWH_YR: 7.7,
    WAN_POWER_SAVED_MWH_YR: 455,
    SDN_EFFICIENCY_FACTOR: 70.1,
    PINNED_IT_PCT: 15,
    FLEXIBLE_IT_PCT: 85,
    /** @deprecated M1 V2 compatibility alias */
    VAULT_TO_POD_NET_RTT_US: 3.17,
    /** @deprecated M1 V2 compatibility alias */
    CLOUD_CONTROL_LOOP_MS: 90.0,
    /** @deprecated M1 V2 compatibility alias */
    POD_SPEED_KMH: 50.0,
  }),

  FINANCIAL: Object.freeze({
    CAPEX_TOTAL_M: 136.7,
    CAPEX_TOTAL_EXACT_M: 136.66,
    CAPEX_DISTRICT_M: 57.31,
    CAPEX_UTILITY_M: 57.31,
    CAPEX_DC_OPERATOR_M: 79.35,
    CAPEX_CRU_PV_BESS_M: 15.30,
    EBITDA_ANNUAL_M: 19.6,
    EBITDA_EXACT_M: 19.61,
    EBITDA_UTILITY_M: 3.64,
    EBITDA_OPERATOR_M: 15.97,
    SIMPLE_PAYBACK_YR: 7.0,
    IRR_PCT: 13.7,
    NPV_4PCT_M: 189,
    NPV_8PCT_M: 77,
    STRESS_IRR_PCT: 4.3,
    CASE1_CAPEX_M: 57.31,
    CASE1_EBITDA_M: 3.64,
    CASE1_LCOH_NET_EUR_MWH: 93.2,
    CASE1_LCOH_GROSS_EUR_MWH: 114.5,
    CASE1_NPV_4PCT_M: 1.14,
    CASE1_NPV_8PCT_M: -18.69,
    CASE1_IRR_PCT: 4.2,
    CASE1_PAYBACK_YR: 15.8,
    CASE1_GRANT_30_IRR_PCT: 7.5,
    CASE1_GRANT_30_LCOH_EUR_MWH: 68,
    HOME_BILL_USCI_EUR_YR: 536,
    HOME_BILL_GAS_EUR_YR: 1001,
    HOME_BILL_ASHP_EUR_YR: 1691,
    TCO_30YR_USCI_M: 520,
    TCO_30YR_GAS_M: 826,
    TCO_30YR_ASHP_M: 936,
    AVOIDED_HEATING_CO2_MIN_TON_YR: 7230,
    AVOIDED_HEATING_CO2_MAX_TON_YR: 7270,
    AVOIDED_HEATING_CO2_TON_YR: 7250,
    AVOIDED_PUE_CO2_MIN_TON_YR: 7780,
    AVOIDED_PUE_CO2_MAX_TON_YR: 14700,
    AVOIDED_PUE_CO2_TON_YR: 11240,
    RESIDUAL_DC_CO2_MIN_TON_YR: 12707,
    RESIDUAL_DC_CO2_MAX_TON_YR: 24011,
    EMBODIED_CEMI_TON: 4628,
    EMBODIED_GGBS_TON: 4178,
    EMBODIED_LC3_TON: 3908,
    AVOIDED_PUE_ENERGY_MWH_YR: 47742,
    /** @deprecated M1 V2 compatibility alias */
    COUNTERFACTUAL_CAPEX_M: 215.59,
  }),

  SURVEY: Object.freeze({
    sampleSize: 105,
    rawSampleSize: 109,
    dcComfortScore: 3.20,
    dcComfortPosNeutralPct: 64.4,
    dcComfortPosPct: 47.1,
    dcComfortNeutralPct: 17.3,
    dcComfortLowPct: 35.6,
    dcComfortApartments: 3.92,
    dcComfortStudents: 3.80,
    dcComfortHouses: 2.87,
    recycledWaterScore: 3.87,
    recycledWaterPosPct: 72.8,
    priorityCheapestBillPct: 42.6,
    priorityReliabilityPct: 33.0,
    priorityCombinedPct: 75.6,
    topConcernNoiseVibrationPct: 35.1,
    topConcernFirePct: 26.6,
    topConcernWaterPct: 26.6,
    topThreeConcernsCombinedPct: 88.3,
  }),
});

export const SCENARIO_LIST = Object.freeze([
  Object.freeze({
    id: 'nominal',
    label: 'Nominal 2045 Design',
    shortLabel: 'Nominal 2045',
    badge: '100% IT · 10°C',
    description: 'Full 10.0 MW IT load at 98% capture (85,848 MWh_th/yr), Dublin mean 10°C ambient, 209.2% net (228.2% gross) heat coverage over 30 km EN 253 70/35°C ring.',
    params: Object.freeze({
      utilization: 1.0,
      heatCaptureEff: 0.98,
      ambientTempC: 10.0,
      rainfallMultiplier: 1.0,
      cisternSoc: 0.85,
      thermalStoreSoc: 0.70,
      sdnEnabled: true,
      vaultFaults: [false, false, false, false, false],
      hthpScenarioB: false,
      timeOfDay: 13.5,
    }),
  }),
  Object.freeze({
    id: 'winter_cold_snap',
    label: 'Winter Cold Snap (−3°C)',
    shortLabel: 'Cold Snap −3°C',
    badge: '100% IT · −3°C',
    description: 'Design-day −3°C peak demand (9.52 MW_th + 0.39 MW_th EN 253 pipe loss = 9.91 MW_th) met by 9.80 MW_th waste heat + 0.11 MW_th diurnal store trim.',
    params: Object.freeze({
      utilization: 1.0,
      heatCaptureEff: 0.98,
      ambientTempC: -3.0,
      rainfallMultiplier: 1.2,
      cisternSoc: 0.90,
      thermalStoreSoc: 0.85,
      sdnEnabled: true,
      vaultFaults: [false, false, false, false, false],
      hthpScenarioB: false,
      timeOfDay: 17.5,
    }),
  }),
  Object.freeze({
    id: 'winter_stress_60',
    label: 'Cold Snap + 60% Stress',
    shortLabel: '60% Stress −3°C',
    badge: '60% IT · HTHP On',
    description: 'Severe winter −3°C with DC throttled to 60% (5.88 MW_th vs 9.91 MW_th incl. pipe loss). 2,500 m³ store + 8.0 MW_th HTHP cover −4.03 MW_th deficit.',
    params: Object.freeze({
      utilization: 0.60,
      heatCaptureEff: 0.98,
      ambientTempC: -3.0,
      rainfallMultiplier: 1.1,
      cisternSoc: 0.88,
      thermalStoreSoc: 0.80,
      sdnEnabled: true,
      vaultFaults: [false, false, false, false, false],
      hthpScenarioB: true,
      timeOfDay: 19.0,
    }),
  }),
  Object.freeze({
    id: 'vault_fault_sdn',
    label: 'Vault 3 Fault + SDN Reroute',
    shortLabel: 'Vault 3 Fault',
    badge: 'V3 Fault · SDN',
    description: 'Vault 3 offline. 3.0 km hollow-core optical ring sustains 87.34% local breakout and SDN shifts 8.0 MW IT load across healthy vaults (70.1× vs EN 253 pumping + loss).',
    params: Object.freeze({
      utilization: 0.80,
      heatCaptureEff: 0.98,
      ambientTempC: 4.0,
      rainfallMultiplier: 1.0,
      cisternSoc: 0.82,
      thermalStoreSoc: 0.72,
      sdnEnabled: true,
      vaultFaults: [false, false, true, false, false],
      hthpScenarioB: false,
      timeOfDay: 14.0,
    }),
  }),
  Object.freeze({
    id: 'summer_exergy',
    label: 'Summer 3-Tier Surplus Cascade',
    shortLabel: 'Summer Cascade',
    badge: '24°C · Buyers + ORC',
    description: 'Summer DHW baseload (3.01 MW_th + 0.39 MW_th pipe loss = 3.40 MW_th) leaves 6.40 MW_th surplus routed to Direct Heat Buyers (€95/MWh), 0.4 MW_e PFAS-free ORC (7.2–8.3%), and N+1 dry coolers.',
    params: Object.freeze({
      utilization: 1.0,
      heatCaptureEff: 0.98,
      ambientTempC: 24.0,
      rainfallMultiplier: 0.6,
      cisternSoc: 0.75,
      thermalStoreSoc: 0.95,
      sdnEnabled: true,
      vaultFaults: [false, false, false, false, false],
      hthpScenarioB: false,
      timeOfDay: 13.0,
    }),
  }),
  Object.freeze({
    id: 'dublin_drought',
    label: 'Dublin 44-Day Drought',
    shortLabel: 'Dublin Drought',
    badge: '0× Rain · 6,700 m³',
    description: 'Zero rainfall input; closed-loop microfluidic cooling & 10,000 m³ cistern (6,700 m³ minimum reserve) sustain 44-day drought autonomy.',
    params: Object.freeze({
      utilization: 1.0,
      heatCaptureEff: 0.98,
      ambientTempC: 21.0,
      rainfallMultiplier: 0.0,
      cisternSoc: 0.67,
      thermalStoreSoc: 0.85,
      sdnEnabled: true,
      vaultFaults: [false, false, false, false, false],
      hthpScenarioB: false,
      timeOfDay: 15.0,
    }),
  }),
  Object.freeze({
    id: 'conservative_stress',
    label: 'Conservative (u=0.70, f=0.80)',
    shortLabel: 'Conservative',
    badge: 'u=0.70 · f=0.80',
    description: 'Conservative −3°C stress margin: 70% IT load and 80% capture yield 49,056 MWh_th/yr (119.6% net of 41,033 MWh_th/yr; −4.31 MW_th peak gap covered by store + HTHP).',
    params: Object.freeze({
      utilization: 0.70,
      heatCaptureEff: 0.80,
      ambientTempC: -3.0,
      rainfallMultiplier: 0.85,
      cisternSoc: 0.78,
      thermalStoreSoc: 0.65,
      sdnEnabled: true,
      vaultFaults: [false, false, false, false, false],
      hthpScenarioB: true,
      timeOfDay: 11.0,
    }),
  }),
]);

export const SCENARIO_PRESETS = Object.freeze(
  Object.fromEntries(SCENARIO_LIST.map((preset) => [preset.id, preset]))
);

export function createDefaultState() {
  const base = SCENARIO_PRESETS.nominal.params;
  return {
    scenarioId: 'nominal',
    utilization: base.utilization,
    heatCaptureEff: base.heatCaptureEff,
    ambientTempC: base.ambientTempC,
    rainfallMultiplier: base.rainfallMultiplier,
    cisternSoc: base.cisternSoc,
    thermalStoreSoc: base.thermalStoreSoc,
    sdnEnabled: base.sdnEnabled,
    vaultFaults: [...base.vaultFaults],
    hthpScenarioB: base.hthpScenarioB,
    timeOfDay: base.timeOfDay,
  };
}

export const DEFAULT_STATE = Object.freeze(createDefaultState());

export function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

export function computeDistrictDemandMw(ambientTempC) {
  const T = Number.isFinite(ambientTempC) ? ambientTempC : 10.0;
  const heatingDeltaK = Math.max(0, CONSTANTS.THERMAL.BALANCE_TEMP_C - T);
  return CONSTANTS.THERMAL.DHW_BASELOAD_MW + heatingDeltaK * CONSTANTS.THERMAL.SPACE_HEAT_SLOPE_MW_PER_K;
}

export function computeHthpCop(ambientTempC) {
  const T = clamp(Number.isFinite(ambientTempC) ? ambientTempC : 10.0, -3.0, 25.0);
  const ratio = (T + 3.0) / 28.0;
  return clamp(
    CONSTANTS.THERMAL.HTHP_COP_MIN + ratio * (CONSTANTS.THERMAL.HTHP_COP_MAX - CONSTANTS.THERMAL.HTHP_COP_MIN),
    CONSTANTS.THERMAL.HTHP_COP_MIN,
    CONSTANTS.THERMAL.HTHP_COP_MAX
  );
}

/**
 * Allocates requested IT load across the 5 subterranean 2.0 MW vaults.
 * Uses iterative water-filling weighted by spatial thermal zone demand when SDN is enabled.
 */
export function allocateVaultLoads(requestedItMw, vaultFaults, sdnEnabled, heatCaptureEff = 0.98) {
  const faults = Array.from({ length: CONSTANTS.DC.VAULT_COUNT }, (_, i) => Boolean(vaultFaults?.[i]));
  const activeIndices = [];
  for (let i = 0; i < CONSTANTS.DC.VAULT_COUNT; i++) {
    if (!faults[i]) activeIndices.push(i);
  }

  const maxAvailableMw = activeIndices.length * CONSTANTS.DC.VAULT_CAPACITY_MW;
  const totalItMw = clamp(requestedItMw, 0, maxAvailableMw);
  const loads = new Array(CONSTANTS.DC.VAULT_COUNT).fill(0);

  if (activeIndices.length > 0 && totalItMw > 0) {
    if (!sdnEnabled) {
      const equalShare = totalItMw / activeIndices.length;
      for (const idx of activeIndices) {
        loads[idx] = Math.min(CONSTANTS.DC.VAULT_CAPACITY_MW, equalShare);
      }
    } else {
      let remaining = totalItMw;
      const open = new Set(activeIndices);
      while (open.size > 0 && remaining > 1e-9) {
        let weightSum = 0;
        for (const idx of open) weightSum += CONSTANTS.DC.VAULT_ZONE_WEIGHTS[idx];
        let cappedAny = false;
        const nextRemaining = remaining;
        for (const idx of [...open]) {
          const share = nextRemaining * (CONSTANTS.DC.VAULT_ZONE_WEIGHTS[idx] / weightSum);
          const headroom = CONSTANTS.DC.VAULT_CAPACITY_MW - loads[idx];
          if (share >= headroom - 1e-9) {
            loads[idx] += headroom;
            remaining -= headroom;
            open.delete(idx);
            cappedAny = true;
          }
        }
        if (!cappedAny) {
          for (const idx of open) {
            loads[idx] += remaining * (CONSTANTS.DC.VAULT_ZONE_WEIGHTS[idx] / weightSum);
          }
          remaining = 0;
        }
      }
    }
  }

  const equalIfActive = activeIndices.length > 0 ? totalItMw / activeIndices.length : 0;
  let sdnShiftedMw = 0;
  for (let i = 0; i < CONSTANTS.DC.VAULT_COUNT; i++) {
    if (!faults[i] && sdnEnabled && loads[i] > equalIfActive) {
      sdnShiftedMw += loads[i] - equalIfActive;
    }
  }
  const faultCount = faults.filter(Boolean).length;
  const nominalPerVault = requestedItMw / CONSTANTS.DC.VAULT_COUNT;
  const reroutedFromFaultMw = Math.min(totalItMw, faultCount * nominalPerVault);

  const vaults = loads.map((itMw, idx) => {
    const heatMw = itMw * heatCaptureEff;
    const shareOfCap = itMw / CONSTANTS.DC.VAULT_CAPACITY_MW;
    return {
      id: idx,
      name: `Vault ${idx + 1}`,
      inspectKey: `vault_${idx}`,
      faulted: faults[idx],
      itMw,
      heatMw,
      loadPct: shareOfCap * 100,
      zoneWeight: CONSTANTS.DC.VAULT_ZONE_WEIGHTS[idx],
      bufferM3: CONSTANTS.DC.BUFFER_PER_VAULT_M3,
      flowPrimaryLmin: (CONSTANTS.THERMAL.PRIMARY_NOMINAL_GROSS_LMIN / CONSTANTS.DC.VAULT_COUNT) * shareOfCap,
      flowSecondaryLmin: (CONSTANTS.THERMAL.SECONDARY_NOMINAL_GROSS_LMIN / CONSTANTS.DC.VAULT_COUNT) * shareOfCap,
    };
  });

  return {
    vaults,
    totalItMw,
    activeVaultCount: activeIndices.length,
    faultedVaultCount: faultCount,
    reroutedFromFaultMw,
    sdnShiftedMw,
  };
}

/**
 * Pure full-system simulation step from input state.
 */
export function computeSimulation(inputState = {}) {
  const s = {
    ...DEFAULT_STATE,
    ...inputState,
    utilization: clamp(Number(inputState.utilization ?? DEFAULT_STATE.utilization), 0.1, 1.0),
    heatCaptureEff: clamp(Number(inputState.heatCaptureEff ?? DEFAULT_STATE.heatCaptureEff), 0.70, 0.99),
    ambientTempC: clamp(Number(inputState.ambientTempC ?? DEFAULT_STATE.ambientTempC), -10, 35),
    rainfallMultiplier: clamp(Number(inputState.rainfallMultiplier ?? DEFAULT_STATE.rainfallMultiplier), 0.0, 2.5),
    cisternSoc: clamp(Number(inputState.cisternSoc ?? DEFAULT_STATE.cisternSoc), 0.05, 1.0),
    thermalStoreSoc: clamp(Number(inputState.thermalStoreSoc ?? DEFAULT_STATE.thermalStoreSoc), 0.0, 1.0),
    sdnEnabled: inputState.sdnEnabled ?? DEFAULT_STATE.sdnEnabled,
    hthpScenarioB: inputState.hthpScenarioB ?? DEFAULT_STATE.hthpScenarioB,
    timeOfDay: ((Number(inputState.timeOfDay ?? DEFAULT_STATE.timeOfDay) % 24) + 24) % 24,
    vaultFaults: Array.from({ length: 5 }, (_, i) => Boolean(inputState.vaultFaults?.[i])),
  };

  // 1. Vault allocation & SDN
  const requestedItMw = s.utilization * CONSTANTS.DC.TOTAL_IT_CAPACITY_MW;
  const alloc = allocateVaultLoads(requestedItMw, s.vaultFaults, s.sdnEnabled, s.heatCaptureEff);
  const totalItMw = alloc.totalItMw;
  const loadRatio = totalItMw / CONSTANTS.DC.TOTAL_IT_CAPACITY_MW;

  // 2. Electrical & BESS
  const grossFacilityMw = totalItMw * CONSTANTS.DC.PUE;
  const annualGrossMWh = grossFacilityMw * CONSTANTS.DC.HOURS_PER_YEAR;
  const daylightPhase = clamp((s.timeOfDay - 6) / 12, 0, 1);
  const solarElev = s.timeOfDay >= 6 && s.timeOfDay <= 18 ? Math.sin(daylightPhase * Math.PI) : 0;
  const seasonSolarFactor = clamp(0.45 + (s.ambientTempC + 5) / 45, 0.38, 1.0);
  const rainCloudFactor = clamp(1 - s.rainfallMultiplier * 0.18, 0.55, 1.0);
  const pvOutputMw = CONSTANTS.DC.PV_PEAK_MW * solarElev * seasonSolarFactor * rainCloudFactor;
  const annualPvMWh = CONSTANTS.DC.PV_ANNUAL_MWH;
  const annualNetGridMWh = Math.max(0, annualGrossMWh - annualPvMWh);

  let bessChargeMw = 0;
  let bessDischargeMw = 0;
  let bessMode = 'Standby';
  if (pvOutputMw > 6.5) {
    bessChargeMw = Math.min(4.0, (pvOutputMw - 6.0) * 0.8);
    bessMode = 'Charging (Solar)';
  } else if ((s.timeOfDay >= 17 && s.timeOfDay <= 21) || s.ambientTempC <= -2 || alloc.faultedVaultCount > 0) {
    bessDischargeMw = Math.min(CONSTANTS.DC.BESS_POWER_MW, grossFacilityMw * 0.35 + (s.ambientTempC <= -2 ? 1.5 : 0));
    bessMode = 'Discharging (Peak Shave)';
  }

  // 3. Thermal & Hydraulic Flows (EN 253 70/35°C Network)
  const capturedHeatMw = totalItMw * s.heatCaptureEff;
  const annualCapturedHeatMWh = capturedHeatMw * CONSTANTS.DC.HOURS_PER_YEAR;
  const annualCoveragePct = (annualCapturedHeatMWh / CONSTANTS.THERMAL.ANNUAL_DEMAND_WITH_LOSS_MWH) * 100;
  const annualGrossCoveragePct = (annualCapturedHeatMWh / CONSTANTS.THERMAL.ANNUAL_DISTRICT_DEMAND_MWH) * 100;
  const annualSurplusMWh = Math.max(0, annualCapturedHeatMWh - CONSTANTS.THERMAL.ANNUAL_DEMAND_WITH_LOSS_MWH);

  const primaryGrossFlowLmin = CONSTANTS.THERMAL.PRIMARY_NOMINAL_GROSS_LMIN * loadRatio;
  const primaryGrossFlowLs = primaryGrossFlowLmin / 60;
  const primaryNetHeatMw = capturedHeatMw * CONSTANTS.THERMAL.PRIMARY_GROSS_SHARE;
  const primaryNetFlowLmin = primaryGrossFlowLmin * s.heatCaptureEff;

  const secondaryGrossFlowLmin = CONSTANTS.THERMAL.SECONDARY_NOMINAL_GROSS_LMIN * loadRatio;
  const secondaryGrossFlowLs = secondaryGrossFlowLmin / 60;
  const secondaryNetHeatMw = capturedHeatMw * CONSTANTS.THERMAL.SECONDARY_GROSS_SHARE;
  const secondaryNetFlowLmin = secondaryGrossFlowLmin * s.heatCaptureEff;

  const pipeLossMw = CONSTANTS.THERMAL.RING_LOSS_MW;
  const districtDemandMw = computeDistrictDemandMw(s.ambientTempC);
  const grossDemandWithLossMw = districtDemandMw + pipeLossMw;
  const annualisedDemandMWh = districtDemandMw * CONSTANTS.DC.HOURS_PER_YEAR;
  const netThermalBalanceMw = capturedHeatMw - grossDemandWithLossMw;
  const ringPumpingKw = CONSTANTS.THERMAL.TOTAL_PUMPING_KW_AVG * loadRatio * (s.sdnEnabled ? 1.0 : 1.45);

  // 4. 3-Tier Summer Surplus Cascade vs Cold-Snap Deficit Coverage
  let surplusMw = 0;
  let deficitMw = 0;
  let thermalStoreChargeMw = 0;
  let thermalStoreDischargeMw = 0;
  let directHeatBuyersMw = 0;
  let orcThermalInputMw = 0;
  let orcOutputKw = 0;
  let dryCoolerRejectionMw = 0;
  let hthpThermalOutputMw = 0;
  let hthpElectricalMw = 0;
  let unmetThermalDeficitMw = 0;
  const hthpCop = computeHthpCop(s.ambientTempC);

  if (netThermalBalanceMw >= 0) {
    surplusMw = netThermalBalanceMw;
    thermalStoreChargeMw = s.thermalStoreSoc < 0.95 ? Math.min(surplusMw, 1.0) : 0.0;
    const rem1 = surplusMw - thermalStoreChargeMw;
    // Tier 1: Direct 70-75°C Heat Buyers (€95/MWh)
    directHeatBuyersMw = Math.min(rem1 * 0.25, 1.25);
    const rem2 = rem1 - directHeatBuyersMw;
    // Tier 2: 0.4 MW (400 kW_e) PFAS-free Micro-ORC (7.2-8.3% eff., nominal 7.8%)
    const orcMaxThermalMw = CONSTANTS.THERMAL.ORC_MAX_KW_E / (1000.0 * CONSTANTS.THERMAL.ORC_ETA_NOMINAL);
    orcThermalInputMw = Math.min(rem2, orcMaxThermalMw);
    orcOutputKw = Math.min(
      CONSTANTS.THERMAL.ORC_MAX_KW_E,
      orcThermalInputMw * 1000.0 * CONSTANTS.THERMAL.ORC_ETA_NOMINAL
    );
    // Tier 3: N+1 Dry Coolers (€0/MWh)
    dryCoolerRejectionMw = Math.max(0.0, rem2 - orcThermalInputMw);
  } else {
    deficitMw = -netThermalBalanceMw;
    thermalStoreDischargeMw = s.thermalStoreSoc > 0.05 ? Math.min(deficitMw * 0.45, 4.0) : 0.0;
    hthpThermalOutputMw = Math.min(CONSTANTS.THERMAL.HTHP_MAX_MW_TH, Math.max(0.0, deficitMw - thermalStoreDischargeMw));
    hthpElectricalMw = hthpThermalOutputMw / hthpCop;
    unmetThermalDeficitMw = Math.max(0.0, deficitMw - thermalStoreDischargeMw - hthpThermalOutputMw);
  }

  const netGridDrawMw = Math.max(
    0,
    grossFacilityMw + hthpElectricalMw + ringPumpingKw / 1000 - pvOutputMw - orcOutputKw / 1000 - bessDischargeMw + bessChargeMw
  );

  // 5. Hydrological Loop (10 ha inert roofs, 10,000 m³ cistern, 44-day reserve)
  const annualHarvestPer100kM3 =
    CONSTANTS.HYDROLOGY.DUBLIN_RAINFALL_MM_YR *
    s.rainfallMultiplier *
    0.001 *
    100000 *
    CONSTANTS.HYDROLOGY.RUNOFF_COEFF *
    CONSTANTS.HYDROLOGY.FILTRATION_EFF;
  const annualRainHarvestM3 =
    CONSTANTS.HYDROLOGY.DUBLIN_RAINFALL_MM_YR *
    s.rainfallMultiplier *
    0.001 *
    CONSTANTS.HYDROLOGY.CATCHMENT_M2 *
    CONSTANTS.HYDROLOGY.RUNOFF_COEFF *
    CONSTANTS.HYDROLOGY.FILTRATION_EFF;
  const dailyHarvestM3 = annualRainHarvestM3 / 365;
  const cisternVolumeM3 = CONSTANTS.HYDROLOGY.CISTERN_CAPACITY_M3 * s.cisternSoc;
  const droughtAutonomyDays = cisternVolumeM3 / CONSTANTS.HYDROLOGY.DAILY_WATER_DEMAND_M3;
  const fullTankAutonomyDays = CONSTANTS.HYDROLOGY.CISTERN_CAPACITY_M3 / CONSTANTS.HYDROLOGY.DAILY_WATER_DEMAND_M3;

  // 6. Optical Ring & SDN Telemetry
  const activeLocalE2eRttUs =
    alloc.faultedVaultCount > 0
      ? CONSTANTS.OPTICAL.LOCAL_E2E_RTT_US + CONSTANTS.OPTICAL.INTER_VAULT_RTT_US * alloc.faultedVaultCount
      : CONSTANTS.OPTICAL.LOCAL_E2E_RTT_US;
  const podSpeedMs = CONSTANTS.OPTICAL.POD_SPEED_KMH / 3.6;
  const localBlindTravelMm = podSpeedMs * (activeLocalE2eRttUs * 1e-6) * 1000;
  const cloudBlindTravelM = podSpeedMs * (CONSTANTS.OPTICAL.CLOUD_CONTROL_LOOP_MS / 1000);
  const wanPowerSavedMWhYr = CONSTANTS.OPTICAL.WAN_POWER_SAVED_MWH_YR * loadRatio;

  // 7. Carbon & Financials
  const avoidedHeatingCo2TonYr =
    CONSTANTS.FINANCIAL.AVOIDED_HEATING_CO2_TON_YR * Math.min(1, annualCapturedHeatMWh / CONSTANTS.THERMAL.ANNUAL_DEMAND_WITH_LOSS_MWH);
  const avoidedPueCo2TonYr = CONSTANTS.FINANCIAL.AVOIDED_PUE_CO2_TON_YR * loadRatio;
  const totalAvoidedCo2TonYr = avoidedHeatingCo2TonYr + avoidedPueCo2TonYr;
  const residualDcCo2MinTonYr = CONSTANTS.FINANCIAL.RESIDUAL_DC_CO2_MIN_TON_YR * loadRatio;
  const residualDcCo2MaxTonYr = CONSTANTS.FINANCIAL.RESIDUAL_DC_CO2_MAX_TON_YR * loadRatio;

  return {
    inputs: s,
    vaults: alloc.vaults,
    electrical: {
      totalItMw,
      requestedItMw,
      activeVaultCount: alloc.activeVaultCount,
      faultedVaultCount: alloc.faultedVaultCount,
      pue: CONSTANTS.DC.PUE,
      grossFacilityMw,
      annualGrossMWh,
      pvOutputMw,
      annualPvMWh,
      annualNetGridMWh,
      bessChargeMw,
      bessDischargeMw,
      bessMode,
      netGridDrawMw,
    },
    thermal: {
      heatCaptureEff: s.heatCaptureEff,
      capturedHeatMw,
      annualCapturedHeatMWh,
      annualCoveragePct,
      annualGrossCoveragePct,
      annualSurplusMWh,
      pipeLossMw,
      grossDemandWithLossMw,
      primaryGrossFlowLmin,
      primaryGrossFlowLs,
      primaryNetHeatMw,
      primaryNetFlowLmin,
      secondaryGrossFlowLmin,
      secondaryGrossFlowLs,
      secondaryNetHeatMw,
      secondaryNetFlowLmin,
      districtDemandMw,
      annualisedDemandMWh,
      netThermalBalanceMw,
      surplusMw,
      deficitMw,
      thermalStoreSoc: s.thermalStoreSoc,
      thermalStoreEnergyMWh: CONSTANTS.THERMAL.THERMAL_STORE_MWH * s.thermalStoreSoc,
      thermalStoreChargeMw,
      thermalStoreDischargeMw,
      directHeatBuyersMw,
      orcThermalInputMw,
      orcOutputKw,
      dryCoolerRejectionMw,
      hthpThermalOutputMw,
      hthpElectricalMw,
      hthpCop,
      scenarioBActive: Boolean(s.hthpScenarioB),
      unmetThermalDeficitMw,
      ringPumpingKw,
      /** @deprecated M1 V2 compatibility alias (removed from Final Report cascade) */
      tcesChargeMw: 0,
      /** @deprecated M1 V2 compatibility alias (removed from Final Report cascade) */
      tiPtesChargeMw: 0,
      /** @deprecated M1 V2 compatibility alias (removed from Final Report cascade) */
      tiPtesElectricEqMw: 0,
      /** @deprecated M1 V2 compatibility alias (removed from Final Report cascade) */
      mofChillerMw: 0,
      /** @deprecated M1 V2 compatibility alias (removed from Final Report cascade) */
      mofCoolingMw: 0,
    },
    hydrology: {
      rainfallMultiplier: s.rainfallMultiplier,
      effectiveRainfallMmYr: CONSTANTS.HYDROLOGY.DUBLIN_RAINFALL_MM_YR * s.rainfallMultiplier,
      annualHarvestPer100kM3,
      annualRainHarvestM3,
      dailyHarvestM3,
      cisternSoc: s.cisternSoc,
      cisternVolumeM3,
      cisternCapacityM3: CONSTANTS.HYDROLOGY.CISTERN_CAPACITY_M3,
      minReserveM3: CONSTANTS.HYDROLOGY.MIN_RESERVE_M3,
      droughtAutonomyDays,
      fullTankAutonomyDays,
      upwMakeupMaxM3Yr: CONSTANTS.HYDROLOGY.UPW_MAKEUP_MAX_M3_YR,
      upwGrade: CONSTANTS.HYDROLOGY.WATER_GRADE_UPW,
      avoidedPotableWaterM3Yr: CONSTANTS.HYDROLOGY.AVOIDED_POTABLE_WATER_M3_YR,
    },
    optical: {
      sdnEnabled: s.sdnEnabled,
      sdnEfficiencyFactor: CONSTANTS.OPTICAL.SDN_EFFICIENCY_FACTOR,
      sdnShiftedMw: alloc.sdnShiftedMw,
      reroutedFromFaultMw: alloc.reroutedFromFaultMw,
      localNetRttUs: CONSTANTS.OPTICAL.LOCAL_NET_RTT_US,
      interVaultRttUs: CONSTANTS.OPTICAL.INTER_VAULT_RTT_US,
      localFixedFibreE2eUs: CONSTANTS.OPTICAL.LOCAL_FIXED_FIBRE_E2E_US,
      activeLocalE2eRttUs,
      cloudNetRttUs: CONSTANTS.OPTICAL.CLOUD_NET_RTT_US,
      cloudTransportRttMs: CONSTANTS.OPTICAL.CLOUD_TRANSPORT_RTT_MS,
      cloudFixedFibreRttMs: CONSTANTS.OPTICAL.CLOUD_FIXED_FIBRE_RTT_MS,
      localBreakoutPct: CONSTANTS.OPTICAL.LOCAL_BREAKOUT_PCT,
      ringSwitchingKw: CONSTANTS.OPTICAL.RING_SWITCHING_KW,
      wanPowerSavedMWhYr,
      /** @deprecated M1 V2 compatibility alias */
      localBlindTravelMm,
      /** @deprecated M1 V2 compatibility alias */
      cloudControlLoopMs: CONSTANTS.OPTICAL.CLOUD_CONTROL_LOOP_MS,
      /** @deprecated M1 V2 compatibility alias */
      cloudBlindTravelM,
    },
    financial: {
      ...CONSTANTS.FINANCIAL,
      avoidedHeatingCo2TonYr,
      avoidedPueCo2TonYr,
      totalAvoidedCo2TonYr,
      residualDcCo2MinTonYr,
      residualDcCo2MaxTonYr,
    },
    survey: CONSTANTS.SURVEY,
  };
}

function makeVaultInspector(idx) {
  return {
    title: `Subterranean AI Vault ${idx + 1} (2.0 MW)`,
    category: 'Level −4 Bedrock · 11-Barrier Plaza Vault',
    description:
      'Reinforced-concrete Level −4 vault (25 × 16 × 6 m = 400 m², 8–12 m depth) beneath car-free public plazas. Protected by 11 safety and acoustic barriers including floating concrete slab on elastomeric rubber bearings, 1.0 m perimeter trench, grounded copper EMF mesh, and <110 dB low-pressure water-mist suppression.',
    specs: [
      '2.0 MW IT (8 × 250 kW racks) · 800 VDC busways (HTS optional) · PUE 1.015',
      '43.0 m³ 15-min vault buffer tank (215 m³ total) + EN 1717 UPW air-gap tank',
      'In-silicon microfluidic cooling: 75°C primary / 45°C secondary',
      '1.00 km NANF Hollow-Core Fibre ring hop (8.16 μs RTT)',
    ],
    getLiveMetrics: (sim) => {
      const v = sim.vaults[idx];
      return [
        ['Status', v.faulted ? 'FAULTED (OFFLINE)' : 'ONLINE (NOMINAL)'],
        ['IT Load', `${v.itMw.toFixed(2)} / 2.00 MW (${v.loadPct.toFixed(0)}%)`],
        ['Captured Heat', `${v.heatMw.toFixed(2)} MW_th`],
        ['75°C Primary Flow', `${v.flowPrimaryLmin.toFixed(1)} L/min`],
        ['Zone Thermal Weight', `${(v.zoneWeight * 100).toFixed(0)}%`],
      ];
    },
  };
}

export const SUBSYSTEM_INFO = Object.freeze({
  vault_0: makeVaultInspector(0),
  vault_1: makeVaultInspector(1),
  vault_2: makeVaultInspector(2),
  vault_3: makeVaultInspector(3),
  vault_4: makeVaultInspector(4),

  energy_centre: {
    title: 'Civic Energy Centre Superblock (5.0 ha)',
    category: 'District Thermal & Grid Hub',
    description:
      'Dedicated 5.0 ha civic utility compound housing the 2,500 m³ pressurised thermal store, 8.0 MW_th backup heat pump bank, 0.4 MW_e PFAS-free micro-ORC, N+1 dry coolers, 8 MW / 32 MWh LFP BESS yard, and water filtration plant.',
    specs: [
      'EN 253 70/35°C interface (30 km network, 13.0 W/m loss = 0.39 MW)',
      '2,500 m³ thermal store (91.4 MWh usable) + 8.0 MW_th backup heat pumps',
      '0.4 MW_e PFAS-free ORC + N+1 dry coolers (zero cooling towers)',
    ],
    getLiveMetrics: (sim) => [
      ['Captured Waste Heat', `${sim.thermal.capturedHeatMw.toFixed(2)} MW_th`],
      ['Demand (incl. 0.39 MW loss)', `${sim.thermal.grossDemandWithLossMw.toFixed(2)} MW_th`],
      ['Net Coverage (Gross)', `${sim.thermal.annualCoveragePct.toFixed(1)}% (${sim.thermal.annualGrossCoveragePct.toFixed(1)}%)`],
      ['BESS Dispatch', `${sim.electrical.bessMode}`],
    ],
  },

  thermal_store: {
    title: '2,500 m³ Pressurised Thermal Store (ΔT = 35 K)',
    category: 'Loop 2 · Thermal Buffering',
    description:
      'Insulated pressurised stratified water tank (ΔT = 35 K, 101.6 MWh gross / 91.4 MWh usable, 15 h winter-average carry) buffering diurnal swings and −3°C cold-snap peaks alongside the 8.0 MW_th backup HTHPs.',
    specs: [
      'Volume: 2,500 m³ pressurised steel/RC tank (ΔT = 35 K)',
      'Capacity: 101.6 MWh gross / 91.4 MWh usable (15 h carry)',
      'Combined >48 h peak resilience with 8.0 MW_th backup heat pumps',
    ],
    getLiveMetrics: (sim) => [
      ['State of Charge', `${(sim.thermal.thermalStoreSoc * 100).toFixed(0)}% (${sim.thermal.thermalStoreEnergyMWh.toFixed(1)} MWh_th)`],
      ['Charge Rate', `${sim.thermal.thermalStoreChargeMw.toFixed(2)} MW_th`],
      ['Discharge Rate', `${sim.thermal.thermalStoreDischargeMw.toFixed(2)} MW_th`],
    ],
  },

  hthp_bank: {
    title: '8.0 MW_th Natural-Refrigerant Backup HTHP Bank',
    category: 'Loop 2 · Peaking & Scenario B',
    description:
      'Backup air-source heat pumps (8.0 MW_th, COP 2.5) and Scenario B 45°C → 75°C fallback upgrade (~8.5 MW_th, COP 4.0–6.0, +€33/MWh LCOH) guaranteeing >48 h cold-snap resilience.',
    specs: [
      'Backup capacity: 8.0 MW_th (COP 2.5) for >48 h peak resilience',
      'Scenario B fallback (40°C → 75°C): COP 4.0–6.0 (Carnot 9.95, +€33/MWh)',
      'Covers −4.31 MW_th cautious peak gap at −3°C (u=0.70, f=0.80)',
    ],
    getLiveMetrics: (sim) => [
      ['Thermal Output', `${sim.thermal.hthpThermalOutputMw.toFixed(2)} MW_th`],
      ['Electrical Draw', `${sim.thermal.hthpElectricalMw.toFixed(2)} MW_e`],
      ['Operating COP', `${sim.thermal.hthpCop.toFixed(2)}`],
      ['Scenario B Fallback', sim.thermal.scenarioBActive ? 'Armed (45°C → 75°C)' : 'Standby'],
    ],
  },

  direct_heat_buyers: {
    title: 'Tier 1 Direct 70–75°C Heat Buyers (€95/MWh)',
    category: '3-Tier Summer Surplus Cascade · Tier 1',
    description:
      'Industrial, commercial, leisure pool, laundry, greenhouse, and adsorption-cooling offtakers purchasing high-exergy 70–75°C surplus heat directly before power conversion.',
    specs: [
      'Tariff: €95/MWh direct thermal offtake',
      'Priority Tier #1 of 44,816 MWh_th/yr surplus (35,852 MWh @ 75°C)',
      'Feeds swimming pools, commercial laundries & greenhouses',
    ],
    getLiveMetrics: (sim) => [
      ['Active Buyer Offtake', `${sim.thermal.directHeatBuyersMw.toFixed(2)} MW_th`],
      ['Total Surplus Available', `${sim.thermal.surplusMw.toFixed(2)} MW_th`],
      ['Annual Surplus Pool', `${sim.thermal.annualSurplusMWh.toFixed(0)} MWh_th/yr`],
    ],
  },

  micro_orc: {
    title: '0.4 MW_e (400 kW_e) PFAS-Free Micro-ORC Skid',
    category: '3-Tier Summer Surplus Cascade · Tier 2',
    description:
      'PFAS-free Organic Rankine Cycle turbine converting residual 75°C surplus heat into clean electricity at 7.2–8.3% efficiency (2.60–2.97 GWh_e/yr, ~€10/MWh thermal value, +€0.35M/yr revenue).',
    specs: [
      'Rated output: 400 kW_e (0.4 MW_e) PFAS-free working fluid',
      'Thermal efficiency: 7.2–8.3% (17.2% Carnot limit, 7.8% nominal)',
      'Annual generation: 2,595–2,966 MWh_e/yr (+€3.5M NPV)',
    ],
    getLiveMetrics: (sim) => [
      ['Thermal Input', `${sim.thermal.orcThermalInputMw.toFixed(2)} MW_th`],
      ['Electrical Generation', `${sim.thermal.orcOutputKw.toFixed(1)} kW_e`],
      ['Rated Cap', '400.0 kW_e'],
    ],
  },

  dry_coolers: {
    title: 'N+1 Low-Noise Dry Coolers (Tier 3 Backup)',
    category: '3-Tier Summer Surplus Cascade · Tier 3',
    description:
      'Zero-evaporation dry heat rejection bank handling residual thermal surplus (€0/MWh) after Direct Heat Buyers and the 400 kW_e Micro-ORC are saturated—avoiding 157,680–175,200 m³/yr of potable tower water.',
    specs: [
      'Zero evaporative water loss (saves 157,680–175,200 m³/yr potable)',
      'Tier #3 N+1 acoustic-shrouded rejection backup (€0/MWh)',
    ],
    getLiveMetrics: (sim) => [
      ['Heat Rejected', `${sim.thermal.dryCoolerRejectionMw.toFixed(2)} MW_th`],
      ['Avoided Potable Water', `${sim.hydrology.avoidedPotableWaterM3Yr.toLocaleString()} m³/yr`],
    ],
  },

  filtration_plant: {
    title: 'Civic Rainwater & 3-Stage Grade A UPW Plant',
    category: 'Loop 3 · Hydrological & Purification Hub',
    description:
      'Integrated filtration facility pairing the 10,000 m³ baffled concrete rainwater cistern with 3-stage Grade A UPW polishing (UF + MCDI + Mixed-Bed/UV-C/BDD) and EN 1717 Type AA/AB physical air-gap separation.',
    specs: [
      '10 ha inert roofs → 55,620 m³/yr (152 m³/day), 6,700 m³ min (44-day reserve)',
      'Grade A UPW (≤3,265 m³/yr, <5.9% yield) · Grade B toilets · Grade C parks',
      'EN 1717 Type AA/AB physical air-gap separation from potable mains',
    ],
    getLiveMetrics: (sim) => [
      ['Cistern Volume', `${sim.hydrology.cisternVolumeM3.toFixed(0)} / 10,000 m³ (${(sim.hydrology.cisternSoc * 100).toFixed(0)}%)`],
      ['Drought Autonomy', `${sim.hydrology.droughtAutonomyDays.toFixed(1)} days`],
      ['Annual Rain Harvest', `${sim.hydrology.annualRainHarvestM3.toFixed(0)} m³/yr`],
      ['UPW Coolant Grade', `${sim.hydrology.upwGrade} (≤3,265 m³/yr)`],
    ],
  },

  rainwater_cistern: {
    title: '10,000 m³ Baffled Concrete Rainwater Cistern',
    category: 'Loop 3 · Hydrological Resilience',
    description:
      'Subterranean reinforced-concrete cistern capturing runoff from 10 ha (100,000 m²) of inert PV/slate roofs (Dublin 772.5 mm/yr, C_r=0.80, η_f=0.90 = 55,620 m³/yr), maintaining a 6,700 m³ minimum 44-day drought reserve.',
    specs: [
      'Capacity: 10,000 m³ (3,318 m³ seasonal swing, 6,700 m³ = 44-day reserve)',
      'Catchment: 100,000 m² (10 ha) inert roofs → 55,620 m³/yr (152 m³/day)',
      'Survey (N=105): 3.87/5.00 recycled-water acceptance (72.8% positive)',
    ],
    getLiveMetrics: (sim) => [
      ['Cistern Volume', `${sim.hydrology.cisternVolumeM3.toFixed(0)} / 10,000 m³ (${(sim.hydrology.cisternSoc * 100).toFixed(0)}%)`],
      ['Drought Autonomy', `${sim.hydrology.droughtAutonomyDays.toFixed(1)} days (Full: ${sim.hydrology.fullTankAutonomyDays.toFixed(1)} d)`],
      ['Annual Rain Harvest', `${sim.hydrology.annualRainHarvestM3.toFixed(0)} m³/yr`],
    ],
  },

  ultrapure_train: {
    title: '3-Stage Semiconductor Grade A Ultrapure Water Train',
    category: 'Loop 3 · Microfluidic Polish',
    description:
      'Closed-loop Stage 1 Dead-End UF (<0.1 kWh/m³) → Stage 2 MCDI (0.234 kWh/m³, ~85% chemical cut) → Stage 3 Mixed-Bed DI + UV-C LED quartz reactors + BDD/Ti₄O₇ PFAS oxidation delivering Grade A UPW makeup (≤3,265 m³/yr).',
    specs: [
      'Grade A UPW: ≤ 1.0 μS/cm · 1–18.2 MΩ·cm · ≤ 0.2–1.0 μm · ≤ 1.0 ppm SiO₂',
      'UF (<0.1 kWh/m³) + MCDI (0.234 kWh/m³) + UV-C + BDD/Ti₄O₇ PFAS cells',
      'EN 1717 Type AA/AB physical air-gap backflow protection',
    ],
    getLiveMetrics: (sim) => [
      ['Primary 75°C Loop Flow', `${sim.thermal.primaryGrossFlowLmin.toFixed(1)} L/min (${sim.thermal.primaryGrossFlowLs.toFixed(1)} L/s)`],
      ['Secondary 45°C Flow', `${sim.thermal.secondaryGrossFlowLmin.toFixed(1)} L/min (${sim.thermal.secondaryGrossFlowLs.toFixed(1)} L/s)`],
      ['Quality & Grade', `${sim.hydrology.upwGrade} · ≤1.0 μS/cm · 1–18.2 MΩ·cm`],
    ],
  },

  rooftop_pv: {
    title: '12 MW_p Inert Rooftop Solar PV Array (CRU Asset)',
    category: 'Behind-the-Meter Power',
    description:
      'District-wide 12.0 MW_p rooftop PV fleet on inert roofs generating 10,956 MWh_e/yr behind the meter to cut net grid import from 88,914 to 77,958 MWh_e/yr.',
    specs: [
      'Installed capacity: 12.0 MW_p · 10,956 MWh_e/yr yield',
      'Part of €15.30M CRU/EirGrid LEU compliance package',
    ],
    getLiveMetrics: (sim) => [
      ['Live PV Generation', `${sim.electrical.pvOutputMw.toFixed(2)} MW_e`],
      ['Annual PV Yield', `${sim.electrical.annualPvMWh.toLocaleString()} MWh_e/yr`],
      ['Net Grid Import', `${sim.electrical.netGridDrawMw.toFixed(2)} MW_e`],
    ],
  },

  bess_yard: {
    title: '8 MW / 32 MWh LFP Battery Energy Storage (BESS)',
    category: 'CRU / EirGrid Grid Support',
    description:
      '4-hour lithium iron phosphate battery yard delivering peak shaving, solar time-shifting, and CRU Large Energy User grid firming.',
    specs: [
      'Power / Energy: 8.0 MW / 32.0 MWh (4-hour duration)',
      'Instantaneous vault backup + EirGrid DS3 frequency response',
    ],
    getLiveMetrics: (sim) => [
      ['Dispatch Mode', sim.electrical.bessMode],
      ['Charge / Discharge', `+${sim.electrical.bessChargeMw.toFixed(2)} / −${sim.electrical.bessDischargeMw.toFixed(2)} MW_e`],
      ['Facility Gross Load', `${sim.electrical.grossFacilityMw.toFixed(2)} MW_e`],
    ],
  },

  hero_apartment: {
    title: 'Hero Mid-Rise Passive House Apartment Block',
    category: 'Residential Building Integration · 5–7 Floors',
    description:
      'Cutaway Passive House apartment block (15 kWh/m²/yr space heat) with instant Heat Interface Units (70°C supply / 35°C return, ≥60°C tankless DHW), radiant floor loops, purple Grade B rainwater risers, and EN 1717 air-gapped potable kitchen mains.',
    specs: [
      'Instant HIU (70/35°C, ≥60°C DHW, zero tank) · €536/yr bill (vs €1,001 gas)',
      'Grade B purple risers (toilets/laundry) + EN 1717 potable kitchen separation',
      'Inert PV roof catchment feeding rainwater downspouts',
    ],
    getLiveMetrics: (sim) => [
      ['EN 253 Supply / Return', '70.0°C / 35.0°C'],
      ['District Demand', `${sim.thermal.districtDemandMw.toFixed(2)} MW_th`],
      ['USCI Home Heat Bill', `€${sim.financial.HOME_BILL_USCI_EUR_YR}/yr (vs €${sim.financial.HOME_BILL_GAS_EUR_YR} gas)`],
    ],
  },

  hero_house: {
    title: 'Hero Passive House Townhouse / Detached Home',
    category: 'Residential Building Integration · 2–3 Floors',
    description:
      'Exposable Passive House dwelling revealing instant HIU, radiant underfloor heating loops, Grade B laundry/WC purple plumbing, EN 1717 potable air-gap, inert PV roof gutters, and Grade C exterior garden irrigation tap.',
    specs: [
      'Passive House envelope: 15 kWh/m²/yr space heat + 9.63 kWh/day DHW',
      'Instant HIU (≥60°C DHW) + radiant UFH + Grade B WC/laundry + Grade C garden tap',
      'Household bill €536/yr vs €1,001 gas / €1,691 ASHP',
    ],
    getLiveMetrics: (sim) => [
      ['Ambient Temp', `${sim.inputs.ambientTempC.toFixed(1)} °C`],
      ['District Heat Load', `${sim.thermal.districtDemandMw.toFixed(2)} MW_th`],
      ['USCI vs ASHP Bill', `€${sim.financial.HOME_BILL_USCI_EUR_YR}/yr vs €${sim.financial.HOME_BILL_ASHP_EUR_YR}/yr`],
    ],
  },

  microchip_die: {
    title: '3D In-Silicon Microfluidic Die Stack (Fig. 3.6)',
    category: 'Loop 1 · Direct-to-Chip Cooling',
    description:
      '880 μm 3D Logic & Memory die stack etched with 50–100 μm branching microchannels and dense micro-pin-fins under a transparent manifold lid, flanked by edge Co-Packaged Optics (CPO) chiplets and backed by a c-BAs substrate + 45°C secondary preheat cold plate.',
    specs: [
      'Grade A UPW enters at 50°C → exits at 75–80°C (ΔT = 25 K, 80% primary)',
      '45°C secondary cold plate captures 20% heat (42°C preheat loop)',
      'Edge CPO optical transceivers on 3.0 km NANF hollow-core fibre ring',
    ],
    getLiveMetrics: (sim) => [
      ['Primary 75°C Capture', `${sim.thermal.primaryNetHeatMw.toFixed(2)} MW_th (${sim.thermal.primaryGrossFlowLs.toFixed(1)} L/s)`],
      ['Secondary 45°C Capture', `${sim.thermal.secondaryNetHeatMw.toFixed(2)} MW_th (${sim.thermal.secondaryGrossFlowLs.toFixed(1)} L/s)`],
      ['Total IT Heat Capture', `${(sim.thermal.heatCaptureEff * 100).toFixed(0)}% (${sim.thermal.capturedHeatMw.toFixed(2)} MW_th)`],
    ],
  },

  civic_plaza: {
    title: 'Public Civic Plaza (Over Level −4 Vault)',
    category: 'Acoustic & Social Mitigation',
    description:
      'Car-free public square sited directly above a Level −4 vault (25 × 16 m = 400 m² footprint), keeping zero vaults under residential buildings and addressing the #1 survey concern (noise/vibration, 35.1%).',
    specs: [
      'Zero vaults under residential foundations (5 plazas × 400 m²)',
      'Survey (N=105): 3.20/5.00 DC comfort (64.4% pos/neutral)',
      '11-barrier isolation: floating slab on rubber bearings + 1.0 m trench',
    ],
    getLiveMetrics: (sim) => [
      ['Active Vaults Below', `${sim.electrical.activeVaultCount} / 5 online`],
      ['Max Fire-Mist Noise', '< 110 dB (subterranean isolated)'],
      ['Survey Top Concern Addressed', 'Noise/Vibration (35.1%)'],
    ],
  },

  civic_hub: {
    title: 'Schools, Health Centre & Community Hub (15.0 ha)',
    category: '2045 Circular District Anchor · 3.0 km HCF Ring',
    description:
      '4 primary schools, 2 secondary schools, primary health centre, and civic hub served by the 30 km EN 253 70/35°C district heating ring and 3.0 km hollow-core fibre network (telehealth, education, smart-grid fault protection, building telemetry).',
    specs: [
      '15.0 ha schools/civic + 9.0 ha commercial + 5.0 ha Energy Centre + 25.0 ha parks',
      '30 km EN 253 70/35°C ring (13.0 W/m loss = 3,421 MWh/yr = 9.1%)',
      '3.17 μs local net RTT · 48.2 μs fixed fibre · 87.34% local breakout',
    ],
    getLiveMetrics: (sim) => [
      ['District Thermal Demand', `${sim.thermal.districtDemandMw.toFixed(2)} MW_th (+0.39 MW loss)`],
      ['EN 253 Pumping Power', `${sim.thermal.ringPumpingKw.toFixed(1)} kW_e`],
      ['Net Heat Coverage', `${sim.thermal.annualCoveragePct.toFixed(1)}%`],
      ['SDN Shift Efficiency', `${sim.optical.sdnEfficiencyFactor.toFixed(1)}×`],
    ],
  },

  residential_district: {
    title: '7,500-Home Circular Residential District (20,000 Residents)',
    category: '180.0 ha Masterplan · 90.0 ha Residential',
    description:
      'Mixed-density 2045 Passive House superblock grid (3,095 buildings, 83.3 dph) heated by recovered data-centre waste heat via the 30 km EN 253 70/35°C district network.',
    specs: [
      '3,300 mid-rise (55 blks) · 1,200 low-rise (40 blks) · 2,100 townhouses · 900 detached',
      'Demand: 37,612 MWh_th/yr (41,033 MWh_th/yr w/ loss) · 12.0°C balance',
      'Avoided heating CO₂: 7,230–7,270 t/yr · 30-yr TCO €520M (vs €826M gas)',
    ],
    getLiveMetrics: (sim) => [
      ['Ambient Temp', `${sim.inputs.ambientTempC.toFixed(1)} °C`],
      ['Total Heat Demand', `${sim.thermal.districtDemandMw.toFixed(2)} MW_th (${sim.thermal.grossDemandWithLossMw.toFixed(2)} w/ loss)`],
      ['Annualised Demand', `${sim.thermal.annualisedDemandMWh.toFixed(0)} MWh_th/yr`],
      ['Avoided Heating CO₂', `${sim.financial.avoidedHeatingCo2TonYr.toFixed(0)} tCO₂/yr (7,230–7,270)`],
    ],
  },

  /** @deprecated M1 V2 compatibility alias (removed from Final Report baseline) */
  tces: {
    title: '[Legacy Draft 3.2] TCES (Removed from Final Report)',
    category: 'Deprecated Compatibility Alias',
    description:
      'Thermochemical Energy Storage (TCES) was removed from the Final Report 3-tier summer surplus cascade in favour of Direct Heat Buyers (€95/MWh), 0.4 MW_e PFAS-free ORC, and N+1 dry coolers.',
    specs: [
      'Removed from Final Report baseline (0.00 MW_th active)',
      'Replaced by Tier 1 Direct 70–75°C Heat Buyers',
    ],
    getLiveMetrics: (sim) => [
      ['Active Charging', `${sim.thermal.tcesChargeMw.toFixed(2)} MW_th (Removed)`],
      ['Tier 1 Direct Buyers', `${sim.thermal.directHeatBuyersMw.toFixed(2)} MW_th`],
      ['Total Surplus Available', `${sim.thermal.surplusMw.toFixed(2)} MW_th`],
    ],
  },

  /** @deprecated M1 V2 compatibility alias (removed from Final Report baseline) */
  ti_ptes: {
    title: '[Legacy Draft 3.2] TI-PTES (Removed from Final Report)',
    category: 'Deprecated Compatibility Alias',
    description:
      'TI-PTES Carnot battery was removed from the Final Report baseline; grid/thermal buffering is provided by the 2,500 m³ thermal store and 8 MW / 32 MWh LFP BESS.',
    specs: [
      'Removed from Final Report baseline (0.00 MW_th active)',
      'Replaced by 2,500 m³ Thermal Store + 8 MW / 32 MWh LFP BESS',
    ],
    getLiveMetrics: (sim) => [
      ['Thermal Input', `${sim.thermal.tiPtesChargeMw.toFixed(2)} MW_th (Removed)`],
      ['Electric Storage Eq.', `${sim.thermal.tiPtesElectricEqMw.toFixed(2)} MW_e`],
      ['BESS Status', sim.electrical.bessMode],
    ],
  },

  /** @deprecated M1 V2 compatibility alias (removed from Final Report baseline) */
  mof_chiller: {
    title: '[Legacy Draft 3.2] MOF Chillers (Removed from Final Report)',
    category: 'Deprecated Compatibility Alias',
    description:
      'Standalone utility MOF chillers were removed from the Final Report baseline; adsorption cooling is served as an external Tier 1 Direct Heat Buyer (€95/MWh).',
    specs: [
      'Removed from Final Report baseline (0.00 MW_th active)',
      'Tier 1 Direct Heat Buyers handle external 70–75°C cooling demand',
    ],
    getLiveMetrics: (sim) => [
      ['Heat Driven Input', `${sim.thermal.mofChillerMw.toFixed(2)} MW_th (Removed)`],
      ['Tier 1 Direct Buyers', `${sim.thermal.directHeatBuyersMw.toFixed(2)} MW_th`],
    ],
  },

  /** @deprecated M1 V2 compatibility alias (removed from Final Report baseline) */
  autonomous_pods: {
    title: '[Legacy Draft 3.2] 3.0 km HCF Ring & Civic Optical Services',
    category: 'Deprecated Compatibility Alias · Optical Ring',
    description:
      'Autonomous V2X pods were removed in Final Report §3.8; the 3.0 km NANF Hollow-Core Fibre ring (3.17 μs local net RTT, 48.2 μs fixed fibre E2E, 143.2 μs wireless E2E, 87.34% local breakout) serves telehealth, interactive education, smart-grid fault protection, and real-time building telemetry.',
    specs: [
      'Local HCF+CPO: 3.17 μs net RTT · 48.2 μs fixed fibre · 143.2 μs wireless E2E',
      'vs Regional Cloud (75 km): 3,135 μs net · 6.34 ms fibre · 7.64 ms wireless',
      '87.34% local breakout · 70.1× SDN shifting vs EN 253 pumping + loss',
    ],
    getLiveMetrics: (sim) => [
      ['Active Wireless E2E RTT', `${sim.optical.activeLocalE2eRttUs.toFixed(1)} μs (3.17 μs net)`],
      ['Fixed Fibre E2E RTT', `${sim.optical.localFixedFibreE2eUs.toFixed(1)} μs`],
      ['WAN Energy Saved', `${sim.optical.wanPowerSavedMWhYr.toFixed(0)} MWh_e/yr`],
    ],
  },
});
