using System;
using System.Collections.Generic;
using System.Globalization;
using System.Reflection;

namespace RakdaSim
{
    internal static class PhysicsTests
    {
        private static int _passed;
        private static int _failed;

        private static int Main(string[] args)
        {
            RunTest("1. All 7 scenario presets produce finite outputs & 5 vaults", TestAllPresetsFinite);
            RunTest("2. Nominal 2045 Design exact KPIs from Final Report", TestNominalKpis);
            RunTest("3. Conservative Stress (-3C, u=0.70, f_cap=0.80) KPIs", TestConservativeStress);
            RunTest("4. Winter Cold Snap (-3C) at 100% IT load (-0.11 MW_th store-covered gap)", TestWinterColdSnap);
            RunTest("5. Cold Snap + 60% Stress (-4.03 MW_th deficit) covered by store + HTHP", TestWinterStress60);
            RunTest("6. Vault 3 Fault + SDN Reroute around optical ring", TestVault3FaultSdn);
            RunTest("7. Summer 3-Tier Surplus Cascade energy conservation & 400 kW_e ORC cap", TestSummerExergyCascade);
            RunTest("8. Dublin hydrological loop (10 ha) & 44-day drought reserve", TestHydrologyDrought);
            RunTest("9. Optical latency, Case 1/2 Financials, Carbon Honesty & N=105 Survey KPIs", TestOpticalFinancialSurvey);
            RunTest("10. Reject Draft 3.2 stale values & preserve legacy compatibility fields", TestNoStaleDraftValues);
            RunTest("11. Inspector metadata & live metrics for all 26 subsystem keys across 7 scenarios", TestSubsystemInspectors);

            Console.WriteLine();
            Console.WriteLine(string.Format(CultureInfo.InvariantCulture,
                "PhysicsTests summary: {0} passed, {1} failed (total {2}).",
                _passed, _failed, _passed + _failed));

            return _failed == 0 ? 0 : 1;
        }

        private static void RunTest(string name, Action testAction)
        {
            try
            {
                testAction();
                _passed++;
                Console.WriteLine("[PASS] " + name);
            }
            catch (Exception ex)
            {
                _failed++;
                Console.Error.WriteLine("[FAIL] " + name + " -> " + ex.Message);
            }
        }

        private static void AssertTrue(bool condition, string message)
        {
            if (!condition) throw new InvalidOperationException(message);
        }

        private static void AssertEqual<T>(T actual, T expected, string label)
        {
            if (!EqualityComparer<T>.Default.Equals(actual, expected))
            {
                throw new InvalidOperationException(string.Format(CultureInfo.InvariantCulture,
                    "{0}: expected {1}, got {2}", label, expected, actual));
            }
        }

        private static void AssertNear(double actual, double expected, double tol, string label)
        {
            if (double.IsNaN(actual) || double.IsInfinity(actual) || Math.Abs(actual - expected) > tol)
            {
                throw new InvalidOperationException(string.Format(CultureInfo.InvariantCulture,
                    "{0}: expected {1} (+/- {2}), got {3}", label, expected, tol, actual));
            }
        }

        private static void AssertAllFinite(object obj, string path)
        {
            if (obj == null) return;
            if (obj is double)
            {
                double d = (double)obj;
                AssertTrue(!double.IsNaN(d) && !double.IsInfinity(d), "Expected finite double at " + path);
                return;
            }
            if (obj is float)
            {
                float f = (float)obj;
                AssertTrue(!float.IsNaN(f) && !float.IsInfinity(f), "Expected finite float at " + path);
                return;
            }
            if (obj is string || obj.GetType().IsPrimitive) return;

            Array arr = obj as Array;
            if (arr != null)
            {
                for (int i = 0; i < arr.Length; i++)
                {
                    AssertAllFinite(arr.GetValue(i), path + "[" + i + "]");
                }
                return;
            }

            FieldInfo[] fields = obj.GetType().GetFields(BindingFlags.Public | BindingFlags.Instance);
            for (int i = 0; i < fields.Length; i++)
            {
                AssertAllFinite(fields[i].GetValue(obj), path + "." + fields[i].Name);
            }
        }

        private static void TestAllPresetsFinite()
        {
            AssertEqual(PhysicsEngine.ScenarioList.Length, 7, "ScenarioList.Length");
            for (int i = 0; i < PhysicsEngine.ScenarioList.Length; i++)
            {
                ScenarioPreset preset = PhysicsEngine.ScenarioList[i];
                SimState st = preset.Params.Clone();
                st.ScenarioId = preset.Id;
                SimResult sim = PhysicsEngine.Compute(st);
                AssertAllFinite(sim, preset.Id);
                AssertEqual(sim.Vaults.Length, 5, preset.Id + ".Vaults.Length");
            }
        }

        private static void TestNominalKpis()
        {
            SimResult sim = PhysicsEngine.Compute(PhysicsEngine.GetPreset("nominal").Params);
            AssertEqual(sim.Electrical.TotalItMw, 10.0, "TotalItMw");
            AssertEqual(sim.Electrical.Pue, 1.015, "Pue");
            AssertEqual((int)Math.Round(sim.Electrical.AnnualGrossMWh), 88914, "AnnualGrossMWh");
            AssertEqual((int)Math.Round(sim.Electrical.AnnualNetGridMWh), 77958, "AnnualNetGridMWh");

            AssertNear(sim.Thermal.CapturedHeatMw, 9.80, 1e-6, "CapturedHeatMw");
            AssertEqual((int)Math.Round(sim.Thermal.AnnualCapturedHeatMWh), 85848, "AnnualCapturedHeatMWh");
            AssertNear(sim.Thermal.AnnualCoveragePct, (85848.0 / 41033.0) * 100.0, 1e-6, "AnnualCoveragePct (net)");
            AssertNear(sim.Thermal.AnnualCoveragePct, 209.22, 0.05, "AnnualCoveragePct ~ 209.22");
            AssertNear(sim.Thermal.AnnualGrossCoveragePct, (85848.0 / 37612.0) * 100.0, 1e-6, "AnnualGrossCoveragePct");
            AssertNear(sim.Thermal.AnnualGrossCoveragePct, 228.25, 0.05, "AnnualGrossCoveragePct ~ 228.25");
            AssertEqual((int)Math.Round(sim.Thermal.AnnualSurplusMWh), 44815, "AnnualSurplusMWh");

            AssertNear(sim.Thermal.PipeLossMw, 0.39, 1e-6, "PipeLossMw");
            AssertNear(sim.Thermal.PrimaryGrossFlowLs, 76.5, 1e-6, "PrimaryGrossFlowLs");
            AssertNear(sim.Thermal.PrimaryGrossFlowLmin, 4590.0, 1e-6, "PrimaryGrossFlowLmin");
            AssertNear(sim.Thermal.PrimaryNetHeatMw, 7.84, 1e-6, "PrimaryNetHeatMw");
            AssertNear(sim.Thermal.PrimaryNetFlowLmin, 4498.2, 0.1, "PrimaryNetFlowLmin");
            AssertNear(sim.Thermal.SecondaryGrossFlowLs, 32.0, 1e-6, "SecondaryGrossFlowLs");
            AssertNear(sim.Thermal.SecondaryGrossFlowLmin, 1920.0, 1e-6, "SecondaryGrossFlowLmin");

            AssertNear(sim.Thermal.DistrictDemandMw, 3.878, 1e-3, "DistrictDemandMw (10C)");
            AssertNear(sim.Thermal.GrossDemandWithLossMw, 4.268, 1e-3, "GrossDemandWithLossMw (10C)");
            AssertEqual(PhysicsEngine.AnnualDistrictDemandMWh, 37612.0, "AnnualDistrictDemandMWh");
            AssertEqual(PhysicsEngine.AnnualNeedWithLossMWh, 41033.0, "AnnualNeedWithLossMWh");
            AssertEqual(PhysicsEngine.BreakevenUtilPct, 47.8, "BreakevenUtilPct");
        }

        private static void TestConservativeStress()
        {
            SimResult sim = PhysicsEngine.Compute(PhysicsEngine.GetPreset("conservative_stress").Params);
            AssertNear(sim.Electrical.TotalItMw, 7.0, 1e-6, "TotalItMw");
            AssertNear(sim.Thermal.CapturedHeatMw, 5.60, 1e-6, "CapturedHeatMw");
            AssertEqual((int)Math.Round(sim.Thermal.AnnualCapturedHeatMWh), 49056, "AnnualCapturedHeatMWh");
            AssertNear(sim.Thermal.AnnualCoveragePct, 119.55, 0.05, "AnnualCoveragePct");
            AssertNear(sim.Thermal.AnnualGrossCoveragePct, 130.43, 0.05, "AnnualGrossCoveragePct");
            AssertNear(sim.Thermal.DistrictDemandMw, 9.52, 1e-6, "DistrictDemandMw");
            AssertNear(sim.Thermal.GrossDemandWithLossMw, 9.91, 1e-6, "GrossDemandWithLossMw");
            AssertNear(sim.Thermal.NetThermalBalanceMw, -4.31, 1e-6, "NetThermalBalanceMw");
            AssertNear(sim.Thermal.DeficitMw, 4.31, 1e-6, "DeficitMw");
            AssertEqual(sim.Thermal.UnmetThermalDeficitMw, 0.0, "UnmetThermalDeficitMw");
        }

        private static void TestWinterColdSnap()
        {
            SimResult sim = PhysicsEngine.Compute(PhysicsEngine.GetPreset("winter_cold_snap").Params);
            AssertNear(PhysicsEngine.ComputeDistrictDemandMw(-3.0), 9.52, 1e-6, "ComputeDistrictDemandMw(-3)");
            AssertNear(sim.Thermal.DistrictDemandMw, 9.52, 1e-6, "DistrictDemandMw");
            AssertNear(sim.Thermal.GrossDemandWithLossMw, 9.91, 1e-6, "GrossDemandWithLossMw");
            AssertNear(sim.Thermal.NetThermalBalanceMw, -0.11, 1e-6, "NetThermalBalanceMw");
            AssertNear(sim.Thermal.DeficitMw, 0.11, 1e-6, "DeficitMw");
            AssertEqual(sim.Thermal.UnmetThermalDeficitMw, 0.0, "UnmetThermalDeficitMw");
        }

        private static void TestWinterStress60()
        {
            SimResult sim = PhysicsEngine.Compute(PhysicsEngine.GetPreset("winter_stress_60").Params);
            AssertNear(sim.Thermal.CapturedHeatMw, 5.88, 1e-6, "CapturedHeatMw");
            AssertNear(sim.Thermal.DeficitMw, 4.03, 1e-6, "DeficitMw");
            AssertTrue(sim.Thermal.ThermalStoreDischargeMw > 0.0, "ThermalStoreDischargeMw > 0");
            AssertTrue(sim.Thermal.HthpThermalOutputMw > 0.0 && sim.Thermal.HthpThermalOutputMw <= 8.0, "HthpThermalOutputMw in (0, 8]");
            AssertTrue(sim.Thermal.HthpCop >= 4.0 && sim.Thermal.HthpCop <= 6.0, "HthpCop in [4.0, 6.0]");
            AssertEqual(sim.Thermal.UnmetThermalDeficitMw, 0.0, "UnmetThermalDeficitMw");
            AssertEqual(PhysicsEngine.ComputeHthpCop(-3.0), 4.0, "ComputeHthpCop(-3)");
            AssertEqual(PhysicsEngine.ComputeHthpCop(25.0), 6.0, "ComputeHthpCop(25)");
        }

        private static void TestVault3FaultSdn()
        {
            SimState stOn = PhysicsEngine.GetPreset("vault_fault_sdn").Params.Clone();
            SimState stOff = stOn.Clone();
            stOff.SdnEnabled = false;

            SimResult simSdnOn = PhysicsEngine.Compute(stOn);
            SimResult simSdnOff = PhysicsEngine.Compute(stOff);

            AssertEqual(simSdnOn.Vaults[2].Faulted, true, "Vault 3 Faulted");
            AssertEqual(simSdnOn.Vaults[2].ItMw, 0.0, "Vault 3 ItMw");
            AssertEqual(simSdnOn.Electrical.ActiveVaultCount, 4, "ActiveVaultCount");
            AssertNear(simSdnOn.Electrical.TotalItMw, 8.0, 1e-6, "TotalItMw");
            for (int i = 0; i < simSdnOn.Vaults.Length; i++)
            {
                AssertTrue(simSdnOn.Vaults[i].ItMw <= 2.0 + 1e-9, "Vault capacity cap");
            }
            AssertEqual(simSdnOn.Optical.SdnEfficiencyFactor, 70.1, "SdnEfficiencyFactor");
            AssertTrue(simSdnOn.Thermal.RingPumpingKw < simSdnOff.Thermal.RingPumpingKw, "SDN reduces pumping power");
            AssertTrue(simSdnOn.Optical.ActiveLocalE2eRttUs < 160.0, "ActiveLocalE2eRttUs < 160");
        }

        private static void TestSummerExergyCascade()
        {
            SimResult sim = PhysicsEngine.Compute(PhysicsEngine.GetPreset("summer_exergy").Params);
            AssertNear(sim.Thermal.DistrictDemandMw, 3.01, 1e-6, "DistrictDemandMw");
            AssertNear(sim.Thermal.GrossDemandWithLossMw, 3.40, 1e-6, "GrossDemandWithLossMw");
            AssertNear(sim.Thermal.SurplusMw, 6.40, 1e-6, "SurplusMw");

            AssertEqual(sim.Thermal.TcesChargeMw, 0.0, "TcesChargeMw removed");
            AssertEqual(sim.Thermal.TiPtesChargeMw, 0.0, "TiPtesChargeMw removed");
            AssertEqual(sim.Thermal.TiPtesElectricEqMw, 0.0, "TiPtesElectricEqMw removed");
            AssertEqual(sim.Thermal.MofChillerMw, 0.0, "MofChillerMw removed");
            AssertEqual(sim.Thermal.MofCoolingMw, 0.0, "MofCoolingMw removed");

            double cascadeSum =
                sim.Thermal.ThermalStoreChargeMw +
                sim.Thermal.DirectHeatBuyersMw +
                sim.Thermal.OrcThermalInputMw +
                sim.Thermal.DryCoolerRejectionMw;
            AssertNear(cascadeSum, sim.Thermal.SurplusMw, 1e-6, "3-tier cascade energy conservation");
            AssertTrue(sim.Thermal.DirectHeatBuyersMw > 0.0, "DirectHeatBuyersMw > 0");
            AssertTrue(sim.Thermal.OrcOutputKw > 0.0 && sim.Thermal.OrcOutputKw <= 400.0, "OrcOutputKw in (0, 400]");

            SimState extreme = PhysicsEngine.GetPreset("summer_exergy").Params.Clone();
            extreme.AmbientTempC = 30.0;
            extreme.ThermalStoreSoc = 1.0;
            SimResult extremeSim = PhysicsEngine.Compute(extreme);
            AssertTrue(extremeSim.Thermal.OrcOutputKw <= 400.0, "Extreme summer OrcOutputKw <= 400");
        }

        private static void TestHydrologyDrought()
        {
            SimResult nominal = PhysicsEngine.Compute(PhysicsEngine.GetPreset("nominal").Params);
            AssertEqual(PhysicsEngine.CatchmentM2, 100000.0, "CatchmentM2");
            AssertNear(nominal.Hydrology.AnnualHarvestPer100kM3, 55620.0, 1e-3, "AnnualHarvestPer100kM3");
            AssertNear(nominal.Hydrology.AnnualRainHarvestM3, 55620.0, 1e-3, "AnnualRainHarvestM3");
            AssertEqual(nominal.Hydrology.MinReserveM3, 6700.0, "MinReserveM3");
            AssertEqual(nominal.Hydrology.UpwMakeupMaxM3Yr, 3265.0, "UpwMakeupMaxM3Yr");
            AssertEqual(nominal.Hydrology.UpwGrade, "Grade A", "UpwGrade");
            AssertEqual(nominal.Hydrology.AvoidedPotableWaterM3Yr, 166440.0, "AvoidedPotableWaterM3Yr");

            SimResult drought = PhysicsEngine.Compute(PhysicsEngine.GetPreset("dublin_drought").Params);
            AssertEqual(drought.Hydrology.AnnualRainHarvestM3, 0.0, "Drought AnnualRainHarvestM3");
            AssertNear(drought.Hydrology.CisternVolumeM3, 6700.0, 1e-6, "Drought CisternVolumeM3");
            AssertNear(drought.Hydrology.DroughtAutonomyDays, 44.0, 1e-6, "DroughtAutonomyDays");
        }

        private static void TestOpticalFinancialSurvey()
        {
            SimResult sim = PhysicsEngine.Compute(PhysicsEngine.GetPreset("nominal").Params);
            AssertEqual(sim.Optical.LocalNetRttUs, 3.17, "LocalNetRttUs");
            AssertEqual(sim.Optical.InterVaultRttUs, 8.16, "InterVaultRttUs");
            AssertEqual(sim.Optical.LocalFixedFibreE2eUs, 48.2, "LocalFixedFibreE2eUs");
            AssertEqual(sim.Optical.ActiveLocalE2eRttUs, 143.2, "ActiveLocalE2eRttUs");
            AssertEqual(sim.Optical.CloudNetRttUs, 3135.0, "CloudNetRttUs");
            AssertEqual(sim.Optical.CloudTransportRttMs, 7.64, "CloudTransportRttMs");
            AssertEqual(sim.Optical.CloudFixedFibreRttMs, 6.34, "CloudFixedFibreRttMs");
            AssertEqual(sim.Optical.LocalBreakoutPct, 87.34, "LocalBreakoutPct");
            AssertEqual(sim.Optical.RingSwitchingKw, 0.87, "RingSwitchingKw");
            AssertEqual(sim.Optical.WanPowerSavedMWhYr, 455.0, "WanPowerSavedMWhYr");

            AssertEqual(sim.Financial.CapexTotalM, 136.7, "CapexTotalM");
            AssertEqual(sim.Financial.CapexTotalExactM, 136.66, "CapexTotalExactM");
            AssertEqual(sim.Financial.CapexDistrictM, 57.31, "CapexDistrictM");
            AssertEqual(sim.Financial.CapexDcOperatorM, 79.35, "CapexDcOperatorM");
            AssertEqual(sim.Financial.EbitdaAnnualM, 19.6, "EbitdaAnnualM");
            AssertEqual(sim.Financial.SimplePaybackYr, 7.0, "SimplePaybackYr");
            AssertEqual(sim.Financial.IrrPct, 13.7, "IrrPct");
            AssertEqual(sim.Financial.Npv4PctM, 189.0, "Npv4PctM");
            AssertEqual(sim.Financial.Npv8PctM, 77.0, "Npv8PctM");
            AssertEqual(sim.Financial.Case1LcohNetEurMWh, 93.2, "Case1LcohNetEurMWh");
            AssertEqual(sim.Financial.Case1IrrPct, 4.2, "Case1IrrPct");
            AssertEqual(sim.Financial.HomeBillUsciEurYr, 536.0, "HomeBillUsciEurYr");
            AssertEqual(sim.Financial.SocietalTco30YrM, 520.0, "SocietalTco30YrM");
            AssertEqual((int)Math.Round(sim.Financial.AvoidedHeatingCo2TonYr), 7250, "AvoidedHeatingCo2TonYr");
            AssertEqual((int)Math.Round(sim.Financial.AvoidedPueCo2TonYr), 11240, "AvoidedPueCo2TonYr");
            AssertEqual((int)Math.Round(sim.Financial.TotalAvoidedCo2TonYr), 18490, "TotalAvoidedCo2TonYr");
            AssertEqual((int)Math.Round(sim.Financial.ResidualDcGridCo2MinTonYr), 12707, "ResidualDcGridCo2MinTonYr");
            AssertEqual((int)Math.Round(sim.Financial.ResidualDcGridCo2MaxTonYr), 24011, "ResidualDcGridCo2MaxTonYr");
            AssertEqual(sim.Financial.EmbodiedGgbsTon, 4178.0, "EmbodiedGgbsTon");

            AssertEqual(sim.Survey.SampleSize, 105, "Survey.SampleSize");
            AssertEqual(sim.Survey.RawSampleSize, 109, "Survey.RawSampleSize");
            AssertEqual(sim.Survey.DcComfortScore, 3.20, "Survey.DcComfortScore");
            AssertEqual(sim.Survey.RecycledWaterScore, 3.87, "Survey.RecycledWaterScore");
            AssertEqual(sim.Survey.RecycledWaterPosPct, 72.8, "Survey.RecycledWaterPosPct");
            AssertEqual(sim.Survey.PriorityCheapestBillPct, 42.6, "Survey.PriorityCheapestBillPct");
            AssertEqual(sim.Survey.PriorityReliabilityPct, 33.0, "Survey.PriorityReliabilityPct");
            AssertEqual(sim.Survey.TopConcernNoiseVibrationPct, 35.1, "Survey.TopConcernNoiseVibrationPct");
        }

        private static void TestNoStaleDraftValues()
        {
            AssertTrue(PhysicsEngine.RingLossWPerM != 7.0, "RingLossWPerM must not be Draft 3.2 7.0");
            AssertTrue(PhysicsEngine.SummerDhwBaselineMw != 1.45, "SummerDhwBaselineMw must not be Draft 3.2 1.45");
            AssertTrue(PhysicsEngine.BalanceTempC != 18.16, "BalanceTempC must not be Draft 3.2 18.16");
            AssertTrue(PhysicsEngine.OrcMaxKwE != 440.0, "OrcMaxKwE must not be Draft 3.2 440");
            AssertTrue(PhysicsEngine.CatchmentM2 != 120000.0, "CatchmentM2 must not be Draft 3.2 120000");
            AssertTrue(PhysicsEngine.SdnEfficiencyFactor != 74.9, "SdnEfficiencyFactor must not be Draft 3.2 74.9");
            AssertTrue(PhysicsEngine.IrrPct != 15.7, "IrrPct must not be Draft 3.2 15.7");
            AssertTrue(PhysicsEngine.SurveyData.SampleSize != 109, "Survey.SampleSize must not be 109");
        }

        private static void TestSubsystemInspectors()
        {
            string[] requiredKeys = new string[]
            {
                "vault_0", "vault_1", "vault_2", "vault_3", "vault_4",
                "energy_centre", "thermal_store", "hthp_bank", "direct_heat_buyers",
                "micro_orc", "dry_coolers", "filtration_plant", "rainwater_cistern",
                "ultrapure_train", "rooftop_pv", "bess_yard", "hero_apartment",
                "hero_house", "microchip_die", "civic_plaza", "civic_hub",
                "residential_district",
                "tces", "ti_ptes", "mof_chiller", "autonomous_pods"
            };

            for (int r = 0; r < requiredKeys.Length; r++)
            {
                AssertTrue(PhysicsEngine.GetSubsystemInfo(requiredKeys[r]) != null, "Missing required key: " + requiredKeys[r]);
            }

            string[] keys = PhysicsEngine.GetAllSubsystemKeys();
            AssertTrue(keys.Length >= 26, "Expected >= 26 subsystem keys, got " + keys.Length);

            for (int p = 0; p < PhysicsEngine.ScenarioList.Length; p++)
            {
                ScenarioPreset preset = PhysicsEngine.ScenarioList[p];
                SimResult sim = PhysicsEngine.Compute(preset.Params);
                for (int i = 0; i < keys.Length; i++)
                {
                    string key = keys[i];
                    SubsystemInfo info = PhysicsEngine.GetSubsystemInfo(key);
                    AssertTrue(info != null, "Missing SubsystemInfo for " + key);
                    AssertTrue(!string.IsNullOrEmpty(info.Title) && !string.IsNullOrEmpty(info.Category) && !string.IsNullOrEmpty(info.Description),
                        "Incomplete metadata for " + key);
                    AssertTrue(info.Specs != null && info.Specs.Length > 0, "Missing specs for " + key);

                    List<KeyValuePair<string, string>> metrics = info.GetLiveMetrics(sim);
                    AssertTrue(metrics != null && metrics.Count > 0, "Missing metrics for " + key);
                    for (int j = 0; j < metrics.Count; j++)
                    {
                        AssertTrue(!string.IsNullOrEmpty(metrics[j].Key) && !string.IsNullOrEmpty(metrics[j].Value),
                            "Empty metric KV for " + key);
                        AssertTrue(!metrics[j].Value.Contains("NaN") && !metrics[j].Value.Contains("Infinity"),
                            "Invalid metric string for " + preset.Id + "." + key + ": " + metrics[j].Value);
                    }
                }
            }
        }
    }
}
