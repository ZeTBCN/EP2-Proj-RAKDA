import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CONSTANTS,
  SCENARIO_LIST,
  SCENARIO_PRESETS,
  SUBSYSTEM_INFO,
  computeSimulation,
  computeDistrictDemandMw,
  computeHthpCop,
} from '../src/physics.js';

function assertAllFinite(obj, path = 'root') {
  if (typeof obj === 'number') {
    assert.ok(Number.isFinite(obj), `Expected finite number at ${path}, got ${obj}`);
  } else if (Array.isArray(obj)) {
    obj.forEach((v, i) => assertAllFinite(v, `${path}[${i}]`));
  } else if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      assertAllFinite(v, `${path}.${k}`);
    }
  }
}

describe('RAKDA-USCI Final Report Physics & Engineering Model (27 Nov 2026)', () => {
  it('runs all 7 scenario presets cleanly with finite outputs', () => {
    assert.equal(SCENARIO_LIST.length, 7);
    for (const preset of SCENARIO_LIST) {
      const sim = computeSimulation({ ...preset.params, scenarioId: preset.id });
      assertAllFinite(sim, preset.id);
      assert.equal(sim.vaults.length, 5);
    }
  });

  it('matches Nominal 2045 Design exact KPIs from Final Report', () => {
    const sim = computeSimulation(SCENARIO_PRESETS.nominal.params);
    assert.equal(sim.electrical.totalItMw, 10.0);
    assert.equal(sim.electrical.pue, 1.015);
    assert.equal(Math.round(sim.electrical.annualGrossMWh), 88914);
    assert.equal(Math.round(sim.electrical.annualNetGridMWh), 77958);

    assert.ok(Math.abs(sim.thermal.capturedHeatMw - 9.80) < 1e-6);
    assert.equal(Math.round(sim.thermal.annualCapturedHeatMWh), 85848);
    assert.ok(Math.abs(sim.thermal.annualCoveragePct - (85848 / 41033) * 100) < 1e-6);
    assert.ok(Math.abs(sim.thermal.annualCoveragePct - 209.22) < 0.05);
    assert.ok(Math.abs(sim.thermal.annualGrossCoveragePct - (85848 / 37612) * 100) < 1e-6);
    assert.ok(Math.abs(sim.thermal.annualGrossCoveragePct - 228.25) < 0.05);
    assert.equal(Math.round(sim.thermal.annualSurplusMWh), 44815);

    assert.ok(Math.abs(sim.thermal.pipeLossMw - 0.39) < 1e-6);
    assert.ok(Math.abs(sim.thermal.primaryGrossFlowLs - 76.5) < 1e-6);
    assert.ok(Math.abs(sim.thermal.primaryGrossFlowLmin - 4590) < 1e-6);
    assert.ok(Math.abs(sim.thermal.primaryNetHeatMw - 7.84) < 1e-6);
    assert.ok(Math.abs(sim.thermal.primaryNetFlowLmin - 4498.2) < 0.1);
    assert.ok(Math.abs(sim.thermal.secondaryGrossFlowLs - 32.0) < 1e-6);
    assert.ok(Math.abs(sim.thermal.secondaryGrossFlowLmin - 1920) < 1e-6);

    assert.ok(Math.abs(sim.thermal.districtDemandMw - 3.878) < 1e-3);
    assert.ok(Math.abs(sim.thermal.grossDemandWithLossMw - 4.268) < 1e-3);
    assert.equal(CONSTANTS.THERMAL.ANNUAL_DISTRICT_DEMAND_MWH, 37612);
    assert.equal(CONSTANTS.THERMAL.ANNUAL_DEMAND_WITH_LOSS_MWH, 41033);
    assert.equal(CONSTANTS.THERMAL.BREAKEVEN_UTIL_PCT, 47.8);
  });

  it('matches Conservative Stress (−3°C, u=0.70, f_cap=0.80) KPIs', () => {
    const sim = computeSimulation(SCENARIO_PRESETS.conservative_stress.params);
    assert.ok(Math.abs(sim.electrical.totalItMw - 7.0) < 1e-6);
    assert.ok(Math.abs(sim.thermal.capturedHeatMw - 5.60) < 1e-6);
    assert.equal(Math.round(sim.thermal.annualCapturedHeatMWh), 49056);
    assert.ok(Math.abs(sim.thermal.annualCoveragePct - 119.55) < 0.05);
    assert.ok(Math.abs(sim.thermal.annualGrossCoveragePct - 130.43) < 0.05);
    assert.ok(Math.abs(sim.thermal.districtDemandMw - 9.52) < 1e-6);
    assert.ok(Math.abs(sim.thermal.grossDemandWithLossMw - 9.91) < 1e-6);
    assert.ok(Math.abs(sim.thermal.netThermalBalanceMw - (-4.31)) < 1e-6);
    assert.ok(Math.abs(sim.thermal.deficitMw - 4.31) < 1e-6);
    assert.equal(sim.thermal.unmetThermalDeficitMw, 0);
  });

  it('handles Winter Cold Snap (−3°C) at 100% IT load (−0.11 MW_th store-covered gap)', () => {
    const sim = computeSimulation(SCENARIO_PRESETS.winter_cold_snap.params);
    assert.ok(Math.abs(computeDistrictDemandMw(-3.0) - 9.52) < 1e-6);
    assert.ok(Math.abs(sim.thermal.districtDemandMw - 9.52) < 1e-6);
    assert.ok(Math.abs(sim.thermal.grossDemandWithLossMw - 9.91) < 1e-6);
    assert.ok(Math.abs(sim.thermal.netThermalBalanceMw - (-0.11)) < 1e-6);
    assert.ok(Math.abs(sim.thermal.deficitMw - 0.11) < 1e-6);
    assert.equal(sim.thermal.unmetThermalDeficitMw, 0);
  });

  it('covers Winter Cold Snap + 60% Stress (−4.03 MW_th deficit) with thermal store + HTHP', () => {
    const sim = computeSimulation(SCENARIO_PRESETS.winter_stress_60.params);
    assert.ok(Math.abs(sim.thermal.capturedHeatMw - 5.88) < 1e-6);
    assert.ok(Math.abs(sim.thermal.deficitMw - 4.03) < 1e-6);
    assert.ok(sim.thermal.thermalStoreDischargeMw > 0);
    assert.ok(sim.thermal.hthpThermalOutputMw > 0 && sim.thermal.hthpThermalOutputMw <= 8.0);
    assert.ok(sim.thermal.hthpCop >= 4.0 && sim.thermal.hthpCop <= 6.0);
    assert.equal(sim.thermal.unmetThermalDeficitMw, 0);
    assert.equal(computeHthpCop(-3.0), 4.0);
    assert.equal(computeHthpCop(25.0), 6.0);
  });

  it('reroutes IT load and optical ring around Vault 3 Fault with SDN', () => {
    const simSdnOn = computeSimulation(SCENARIO_PRESETS.vault_fault_sdn.params);
    const simSdnOff = computeSimulation({ ...SCENARIO_PRESETS.vault_fault_sdn.params, sdnEnabled: false });

    assert.equal(simSdnOn.vaults[2].faulted, true);
    assert.equal(simSdnOn.vaults[2].itMw, 0);
    assert.equal(simSdnOn.electrical.activeVaultCount, 4);
    assert.ok(Math.abs(simSdnOn.electrical.totalItMw - 8.0) < 1e-6);
    for (const v of simSdnOn.vaults) {
      assert.ok(v.itMw <= 2.0 + 1e-9);
    }
    assert.equal(simSdnOn.optical.sdnEfficiencyFactor, 70.1);
    assert.ok(simSdnOn.thermal.ringPumpingKw < simSdnOff.thermal.ringPumpingKw);
    assert.ok(simSdnOn.optical.activeLocalE2eRttUs < 160);
  });

  it('conserves energy across the 3-tier Summer Surplus Cascade and caps Micro-ORC at 400 kW_e', () => {
    const sim = computeSimulation(SCENARIO_PRESETS.summer_exergy.params);
    assert.ok(Math.abs(sim.thermal.districtDemandMw - 3.01) < 1e-6);
    assert.ok(Math.abs(sim.thermal.grossDemandWithLossMw - 3.40) < 1e-6);
    assert.ok(Math.abs(sim.thermal.surplusMw - 6.40) < 1e-6);

    assert.equal(sim.thermal.tcesChargeMw, 0);
    assert.equal(sim.thermal.tiPtesChargeMw, 0);
    assert.equal(sim.thermal.tiPtesElectricEqMw, 0);
    assert.equal(sim.thermal.mofChillerMw, 0);
    assert.equal(sim.thermal.mofCoolingMw, 0);

    const cascadeSum =
      sim.thermal.thermalStoreChargeMw +
      sim.thermal.directHeatBuyersMw +
      sim.thermal.orcThermalInputMw +
      sim.thermal.dryCoolerRejectionMw;
    assert.ok(Math.abs(cascadeSum - sim.thermal.surplusMw) < 1e-6);
    assert.ok(sim.thermal.directHeatBuyersMw > 0);
    assert.ok(sim.thermal.orcOutputKw > 0 && sim.thermal.orcOutputKw <= 400);

    const extremeSummer = computeSimulation({
      ...SCENARIO_PRESETS.summer_exergy.params,
      ambientTempC: 30,
      thermalStoreSoc: 1.0,
    });
    assert.ok(extremeSummer.thermal.orcOutputKw <= 400);
  });

  it('models Dublin hydrological loop (10 ha catchment) and 44-day drought reserve', () => {
    const nominal = computeSimulation(SCENARIO_PRESETS.nominal.params);
    assert.equal(CONSTANTS.HYDROLOGY.CATCHMENT_M2, 100000);
    assert.ok(Math.abs(nominal.hydrology.annualHarvestPer100kM3 - 55620) < 1e-3);
    assert.ok(Math.abs(nominal.hydrology.annualRainHarvestM3 - 55620) < 1e-3);
    assert.equal(nominal.hydrology.minReserveM3, 6700);
    assert.equal(nominal.hydrology.upwMakeupMaxM3Yr, 3265);
    assert.equal(nominal.hydrology.upwGrade, 'Grade A');
    assert.equal(nominal.hydrology.avoidedPotableWaterM3Yr, 166440);

    const drought = computeSimulation(SCENARIO_PRESETS.dublin_drought.params);
    assert.equal(drought.hydrology.annualRainHarvestM3, 0);
    assert.ok(Math.abs(drought.hydrology.cisternVolumeM3 - 6700) < 1e-6);
    assert.ok(Math.abs(drought.hydrology.droughtAutonomyDays - 44.0) < 1e-6);
  });

  it('matches Optical Latency, Case 1/2 Economics, Carbon Honesty & N=105 Survey KPIs', () => {
    const sim = computeSimulation(SCENARIO_PRESETS.nominal.params);
    assert.equal(sim.optical.localNetRttUs, 3.17);
    assert.equal(sim.optical.interVaultRttUs, 8.16);
    assert.equal(sim.optical.localFixedFibreE2eUs, 48.2);
    assert.equal(sim.optical.activeLocalE2eRttUs, 143.2);
    assert.equal(sim.optical.cloudNetRttUs, 3135);
    assert.equal(sim.optical.cloudTransportRttMs, 7.64);
    assert.equal(sim.optical.cloudFixedFibreRttMs, 6.34);
    assert.equal(sim.optical.localBreakoutPct, 87.34);
    assert.equal(sim.optical.ringSwitchingKw, 0.87);
    assert.equal(sim.optical.wanPowerSavedMWhYr, 455);

    assert.equal(sim.financial.CAPEX_TOTAL_M, 136.7);
    assert.equal(sim.financial.CAPEX_TOTAL_EXACT_M, 136.66);
    assert.equal(sim.financial.CAPEX_DISTRICT_M, 57.31);
    assert.equal(sim.financial.CAPEX_DC_OPERATOR_M, 79.35);
    assert.equal(sim.financial.EBITDA_ANNUAL_M, 19.6);
    assert.equal(sim.financial.SIMPLE_PAYBACK_YR, 7.0);
    assert.equal(sim.financial.IRR_PCT, 13.7);
    assert.equal(sim.financial.NPV_4PCT_M, 189);
    assert.equal(sim.financial.NPV_8PCT_M, 77);
    assert.equal(sim.financial.CASE1_LCOH_NET_EUR_MWH, 93.2);
    assert.equal(sim.financial.CASE1_IRR_PCT, 4.2);
    assert.equal(sim.financial.HOME_BILL_USCI_EUR_YR, 536);
    assert.equal(sim.financial.TCO_30YR_USCI_M, 520);
    assert.equal(Math.round(sim.financial.avoidedHeatingCo2TonYr), 7250);
    assert.equal(Math.round(sim.financial.avoidedPueCo2TonYr), 11240);
    assert.equal(Math.round(sim.financial.totalAvoidedCo2TonYr), 18490);
    assert.equal(Math.round(sim.financial.residualDcCo2MinTonYr), 12707);
    assert.equal(Math.round(sim.financial.residualDcCo2MaxTonYr), 24011);
    assert.equal(sim.financial.EMBODIED_GGBS_TON, 4178);

    assert.equal(CONSTANTS.SURVEY.sampleSize, 105);
    assert.equal(CONSTANTS.SURVEY.rawSampleSize, 109);
    assert.equal(CONSTANTS.SURVEY.dcComfortScore, 3.20);
    assert.equal(CONSTANTS.SURVEY.recycledWaterScore, 3.87);
    assert.equal(CONSTANTS.SURVEY.recycledWaterPosPct, 72.8);
    assert.equal(CONSTANTS.SURVEY.priorityCheapestBillPct, 42.6);
    assert.equal(CONSTANTS.SURVEY.priorityReliabilityPct, 33.0);
    assert.equal(CONSTANTS.SURVEY.topConcernNoiseVibrationPct, 35.1);
  });

  it('rejects all Draft 3.2 stale values and provides V2 compatibility aliases', () => {
    assert.notEqual(CONSTANTS.THERMAL.RING_LOSS_W_PER_M, 7.0);
    assert.notEqual(CONSTANTS.THERMAL.SUMMER_DHW_BASELINE_MW, 1.45);
    assert.notEqual(CONSTANTS.THERMAL.BALANCE_TEMP_C, 18.16);
    assert.notEqual(CONSTANTS.THERMAL.ORC_MAX_KW_E, 440);
    assert.notEqual(CONSTANTS.HYDROLOGY.CATCHMENT_M2, 120000);
    assert.notEqual(CONSTANTS.OPTICAL.SDN_EFFICIENCY_FACTOR, 74.9);
    assert.notEqual(CONSTANTS.FINANCIAL.IRR_PCT, 15.7);
    assert.notEqual(CONSTANTS.SURVEY.sampleSize, 109);

    const sim = computeSimulation(SCENARIO_PRESETS.nominal.params);
    assert.doesNotThrow(() => {
      sim.thermal.tcesChargeMw.toFixed(2);
      sim.thermal.tiPtesChargeMw.toFixed(2);
      sim.thermal.mofChillerMw.toFixed(2);
      sim.optical.localBlindTravelMm.toFixed(2);
      sim.optical.cloudBlindTravelM.toFixed(2);
      assert.ok(Number.isFinite(sim.financial.COUNTERFACTUAL_CAPEX_M));
    });
  });

  it('provides valid Inspector metadata and live metrics for all 26 subsystem keys across all 7 scenarios', () => {
    const requiredKeys = [
      'vault_0', 'vault_1', 'vault_2', 'vault_3', 'vault_4',
      'energy_centre', 'thermal_store', 'hthp_bank', 'direct_heat_buyers',
      'micro_orc', 'dry_coolers', 'filtration_plant', 'rainwater_cistern',
      'ultrapure_train', 'rooftop_pv', 'bess_yard', 'hero_apartment',
      'hero_house', 'microchip_die', 'civic_plaza', 'civic_hub',
      'residential_district',
      'tces', 'ti_ptes', 'mof_chiller', 'autonomous_pods',
    ];
    for (const key of requiredKeys) {
      assert.ok(key in SUBSYSTEM_INFO, `Missing SUBSYSTEM_INFO key: ${key}`);
    }
    for (const preset of SCENARIO_LIST) {
      const sim = computeSimulation({ ...preset.params, scenarioId: preset.id });
      for (const key of Object.keys(SUBSYSTEM_INFO)) {
        const info = SUBSYSTEM_INFO[key];
        assert.ok(info.title && info.category && info.description);
        assert.ok(Array.isArray(info.specs) && info.specs.length > 0);
        const metrics = info.getLiveMetrics(sim);
        assert.ok(Array.isArray(metrics) && metrics.length > 0);
        for (const [label, value] of metrics) {
          assert.equal(typeof label, 'string');
          assert.equal(typeof value, 'string');
          assert.ok(!value.includes('NaN') && !value.includes('undefined'), `${preset.id}.${key} -> ${label}: ${value}`);
        }
      }
    }
  });
});
