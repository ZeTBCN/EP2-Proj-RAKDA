using System;
using System.Collections.Generic;
using System.Globalization;

namespace RakdaSim
{
    public sealed class SimState
    {
        public string ScenarioId;
        public double Utilization;
        public double HeatCaptureEff;
        public double AmbientTempC;
        public double RainfallMultiplier;
        public double CisternSoc;
        public double ThermalStoreSoc;
        public bool SdnEnabled;
        public bool HthpScenarioB;
        public double TimeOfDay;
        public bool[] VaultFaults;

        public SimState()
        {
            ScenarioId = "nominal";
            Utilization = 1.0;
            HeatCaptureEff = 0.98;
            AmbientTempC = 10.0;
            RainfallMultiplier = 1.0;
            CisternSoc = 0.85;
            ThermalStoreSoc = 0.70;
            SdnEnabled = true;
            HthpScenarioB = false;
            TimeOfDay = 13.5;
            VaultFaults = new bool[5];
        }

        public SimState Clone()
        {
            SimState copy = new SimState();
            copy.ScenarioId = ScenarioId;
            copy.Utilization = Utilization;
            copy.HeatCaptureEff = HeatCaptureEff;
            copy.AmbientTempC = AmbientTempC;
            copy.RainfallMultiplier = RainfallMultiplier;
            copy.CisternSoc = CisternSoc;
            copy.ThermalStoreSoc = ThermalStoreSoc;
            copy.SdnEnabled = SdnEnabled;
            copy.HthpScenarioB = HthpScenarioB;
            copy.TimeOfDay = TimeOfDay;
            copy.VaultFaults = new bool[5];
            if (VaultFaults != null)
            {
                int len = Math.Min(5, VaultFaults.Length);
                for (int i = 0; i < len; i++)
                {
                    copy.VaultFaults[i] = VaultFaults[i];
                }
            }
            return copy;
        }
    }

    public sealed class ScenarioPreset
    {
        public string Id;
        public string Label;
        public string ShortLabel;
        public string Badge;
        public string Description;
        public SimState Params;
    }

    public sealed class VaultTelemetry
    {
        public int Id;
        public string Name;
        public string InspectKey;
        public bool Faulted;
        public double ItMw;
        public double HeatMw;
        public double LoadPct;
        public double ZoneWeight;
        public double BufferM3;
        public double FlowPrimaryLmin;
        public double FlowSecondaryLmin;
    }

    public sealed class ElectricalTelemetry
    {
        public double TotalItMw;
        public double RequestedItMw;
        public int ActiveVaultCount;
        public int FaultedVaultCount;
        public double Pue;
        public double GrossFacilityMw;
        public double AnnualGrossMWh;
        public double PvOutputMw;
        public double AnnualPvMWh;
        public double AnnualNetGridMWh;
        public double BessChargeMw;
        public double BessDischargeMw;
        public string BessMode;
        public double NetGridDrawMw;
    }

    public sealed class ThermalTelemetry
    {
        public double HeatCaptureEff;
        public double CapturedHeatMw;
        public double AnnualCapturedHeatMWh;
        public double AnnualCoveragePct;
        public double AnnualGrossCoveragePct;
        public double AnnualSurplusMWh;
        public double PipeLossMw;
        public double GrossDemandWithLossMw;
        public double PrimaryGrossFlowLmin;
        public double PrimaryGrossFlowLs;
        public double PrimaryNetHeatMw;
        public double PrimaryNetFlowLmin;
        public double SecondaryGrossFlowLmin;
        public double SecondaryGrossFlowLs;
        public double SecondaryNetHeatMw;
        public double SecondaryNetFlowLmin;
        public double DistrictDemandMw;
        public double AnnualisedDemandMWh;
        public double NetThermalBalanceMw;
        public double SurplusMw;
        public double DeficitMw;
        public double ThermalStoreSoc;
        public double ThermalStoreEnergyMWh;
        public double ThermalStoreChargeMw;
        public double ThermalStoreDischargeMw;
        public double DirectHeatBuyersMw;
        public double OrcThermalInputMw;
        public double OrcOutputKw;
        public double DryCoolerRejectionMw;
        public double HthpThermalOutputMw;
        public double HthpElectricalMw;
        public double HthpCop;
        public bool ScenarioBActive;
        public double UnmetThermalDeficitMw;
        public double RingPumpingKw;
        // Legacy V2 compatibility aliases (removed from Final Report baseline -> 0.0)
        public double TcesChargeMw;
        public double TiPtesChargeMw;
        public double TiPtesElectricEqMw;
        public double MofChillerMw;
        public double MofCoolingMw;
    }

    public sealed class HydrologyTelemetry
    {
        public double RainfallMultiplier;
        public double EffectiveRainfallMmYr;
        public double AnnualHarvestPer100kM3;
        public double AnnualRainHarvestM3;
        public double DailyHarvestM3;
        public double CisternSoc;
        public double CisternVolumeM3;
        public double CisternCapacityM3;
        public double MinReserveM3;
        public double DroughtAutonomyDays;
        public double FullTankAutonomyDays;
        public double UpwMakeupMaxM3Yr;
        public string UpwGrade;
        public double AvoidedPotableWaterM3Yr;
    }

    public sealed class OpticalTelemetry
    {
        public bool SdnEnabled;
        public double SdnEfficiencyFactor;
        public double SdnShiftedMw;
        public double ReroutedFromFaultMw;
        public double LocalNetRttUs;
        public double InterVaultRttUs;
        public double LocalFixedFibreE2eUs;
        public double ActiveLocalE2eRttUs;
        public double CloudNetRttUs;
        public double CloudTransportRttMs;
        public double CloudFixedFibreRttMs;
        public double LocalBreakoutPct;
        public double RingSwitchingKw;
        public double WanPowerSavedMWhYr;
        // Legacy V2 compatibility aliases
        public double LocalBlindTravelMm;
        public double CloudControlLoopMs;
        public double CloudBlindTravelM;
    }

    public sealed class FinancialTelemetry
    {
        public double CapexTotalM;
        public double CapexTotalExactM;
        public double CapexDistrictM;
        public double CapexUtilityM;
        public double CapexDcOperatorM;
        public double CapexCruPvBessM;
        public double CounterfactualCapexM;
        public double CapexSavingsM;
        public double RevenueAnnualM;
        public double OpexAnnualM;
        public double EbitdaAnnualM;
        public double EbitdaExactM;
        public double EbitdaUtilityM;
        public double EbitdaOperatorM;
        public double Repex30YrM;
        public double SimplePaybackYr;
        public double IrrPct;
        public double Npv4PctM;
        public double DiscountedPayback4PctYr;
        public double Npv8PctM;
        public double DiscountedPayback8PctYr;
        public double StressIrrPct;
        public double Case1CapexM;
        public double Case1EbitdaAnnualM;
        public double Case1LcohNetEurMWh;
        public double Case1LcohGrossEurMWh;
        public double Case1Npv4PctM;
        public double Case1Npv8PctM;
        public double Case1IrrPct;
        public double Case1PaybackYr;
        public double Case1Grant30IrrPct;
        public double Case1Grant30LcohEurMWh;
        public double HomeBillUsciEurYr;
        public double HomeBillGasEurYr;
        public double HomeBillAshpEurYr;
        public double SocietalTco30YrM;
        public double GasTco30YrM;
        public double AshpTco30YrM;
        public double AvoidedHeatingCo2TonYr;
        public double AvoidedPueCo2TonYr;
        public double AvoidedPueEnergyMWhYr;
        public double TotalAvoidedCo2TonYr;
        public double ResidualDcGridCo2MinTonYr;
        public double ResidualDcGridCo2MaxTonYr;
        public double EmbodiedCemITon;
        public double EmbodiedGgbsTon;
        public double EmbodiedLc3Ton;
    }

    public sealed class SurveyStats
    {
        public int SampleSize;
        public int RawSampleSize;
        public double DcComfortScore;
        public double DcComfortPosNeutralPct;
        public double DcComfortPosPct;
        public double DcComfortNeutralPct;
        public double DcComfortLowPct;
        public double DcComfortApartments;
        public double DcComfortStudents;
        public double DcComfortHouses;
        public double RecycledWaterScore;
        public double RecycledWaterPosPct;
        public double PriorityCheapestBillPct;
        public double PriorityReliabilityPct;
        public double PriorityCombinedPct;
        public double TopConcernNoiseVibrationPct;
        public double TopConcernFirePct;
        public double TopConcernWaterPct;
        public double TopThreeConcernsCombinedPct;
    }

    public sealed class SimResult
    {
        public SimState Inputs;
        public VaultTelemetry[] Vaults;
        public ElectricalTelemetry Electrical;
        public ThermalTelemetry Thermal;
        public HydrologyTelemetry Hydrology;
        public OpticalTelemetry Optical;
        public FinancialTelemetry Financial;
        public SurveyStats Survey;
    }

    public sealed class SubsystemInfo
    {
        public string Key;
        public string Title;
        public string Category;
        public string Description;
        public string[] Specs;
        private readonly Func<SimResult, List<KeyValuePair<string, string>>> _metricsFactory;

        public SubsystemInfo(
            string key,
            string title,
            string category,
            string description,
            string[] specs,
            Func<SimResult, List<KeyValuePair<string, string>>> metricsFactory)
        {
            Key = key;
            Title = title;
            Category = category;
            Description = description;
            Specs = specs;
            _metricsFactory = metricsFactory;
        }

        public List<KeyValuePair<string, string>> GetLiveMetrics(SimResult sim)
        {
            if (_metricsFactory == null)
            {
                return new List<KeyValuePair<string, string>>();
            }
            return _metricsFactory(sim);
        }
    }

    public static class PhysicsEngine
    {
        private static readonly CultureInfo Inv = CultureInfo.InvariantCulture;

        // District constants — Final Report (RAKDA-USCI.docx, 27 Nov 2026)
        public const double DistrictAreaHa = 180.0;
        public const int DistrictResidents = 20000;
        public const int DistrictHomes = 7500;
        public const int DistrictHomesUpperCheck = 8000;
        public const int DistrictBuildings = 3095;
        public const double ResidentialHa = 90.0;
        public const double DensityDph = 83.3;
        public const double GrossDensityResHa = 111.0;
        public const double RoadsHa = 36.0;
        public const double ParksHa = 25.0;
        public const double SchoolsHa = 15.0;
        public const double SchoolsRequiredHa = 15.54;
        public const double RetailCivicHa = 14.0;
        public const double CommercialHa = 9.0;
        public const double EnergyCentreHa = 5.0;
        public const double ApartmentSharePct = 60.0;

        // Data Centre constants
        public const int VaultCount = 5;
        public const double VaultCapacityMw = 2.0;
        public const double TotalItCapacityMw = 10.0;
        public const double VaultFootprintM2 = 400.0;
        public const double VaultWidthM = 25.0;
        public const double VaultLengthM = 16.0;
        public const double VaultHeightM = 6.0;
        public const double VaultTotalFootprintM2 = 2000.0;
        public const double VaultDepthMinM = 8.0;
        public const double VaultDepthMaxM = 12.0;
        public const int RacksPerVault = 8;
        public const int TotalRacks = 40;
        public const double RackPowerKw = 250.0;
        public const double DcBusVoltageV = 800.0;
        public const double HoursPerYear = 8760.0;
        public const double Pue = 1.015;
        public const double CounterfactualPue = 1.56;
        public const double AnnualGrossMWh = 88914.0;
        public const double AnnualNetGridMWh = 77958.0;
        public const double PvPeakMw = 12.0;
        public const double PvAnnualMWh = 10956.0;
        public const double BessPowerMw = 8.0;
        public const double BessEnergyMWh = 32.0;
        public const double BufferPerVaultM3 = 43.0;
        public const double BufferTotalM3 = 215.0;
        public const double BufferDtK = 10.0;
        public const double BufferCarryMin = 15.0;
        public const double WaterMistDbMax = 110.0;
        public static readonly double[] VaultZoneWeights = new double[] { 0.24, 0.22, 0.20, 0.18, 0.16 };

        // Thermal constants (EN 253 70/35°C)
        public const double PrimaryTempC = 75.0;
        public const double PrimaryInletC = 50.0;
        public const double PrimaryDtK = 25.0;
        public const double PrimaryGrossShare = 0.80;
        public const double PrimaryNominalGrossLs = 76.5;
        public const double PrimaryNominalGrossLmin = 4590.0;
        public const double SecondaryTempC = 45.0;
        public const double SecondaryPreheatC = 42.0;
        public const double SecondaryDtK = 15.0;
        public const double SecondaryGrossShare = 0.20;
        public const double SecondaryNominalGrossLs = 32.0;
        public const double SecondaryNominalGrossLmin = 1920.0;
        public const double NetworkSupplyTempC = 70.0;
        public const double NetworkReturnTempC = 35.0;
        public const double GroundTempC = 10.0;
        public const double PipeRMkW = 6.53;
        public const double RingLengthKm = 30.0;
        public const double RingLossWPerM = 13.0;
        public const double RingLossMw = 0.39;
        public const double RingLossMWhYr = 3421.0;
        public const double RingLossPct = 9.1;
        public const double PrimaryPumpingKw = 21.9;
        public const double PrimaryPumpingMWhYr = 191.0;
        public const double NetworkPumpingMWhYr = 68.0;
        public const double TotalPumpingMWhYr = 259.0;
        public const double TotalPumpingAvgKw = 29.6;
        public const double AnnualSpaceHeatMWh = 11250.0;
        public const double AnnualDhwMWh = 26362.0;
        public const double AnnualDistrictDemandMWh = 37612.0;
        public const double AnnualDistrictDemandExactMWh = 37612.0;
        public const double AnnualNeedWithLossMWh = 41033.0;
        public const double Annual8000HomesDemandMWh = 40120.0;
        public const double DesignDayTempC = -3.0;
        public const double ColdSnapPeakMw = 9.52;
        public const double ColdSnapPeakWithLossMw = 9.91;
        public const double DhwBaseloadMw = 3.01;
        public const double SummerDhwBaselineMw = 3.01;
        public const double WinterAvgDemandMw = 5.61;
        public const double BalanceTempC = 12.0;
        public const double Hdd12 = 1213.0;
        public static readonly double SpaceHeatSlopeMwPerK = (9.52 - 3.01) / (12.0 - (-3.0));
        public const double BreakevenUtilPct = 47.8;
        public const double BreakevenUtil80Pct = 58.6;
        public const double ThermalStoreM3 = 2500.0;
        public const double ThermalStoreDtK = 35.0;
        public const double ThermalStoreGrossMWh = 101.6;
        public const double ThermalStoreMWh = 91.4;
        public const double ThermalStoreCarryH = 15.0;
        public const double PeakResilienceH = 48.0;
        public const double HthpMaxMwTh = 8.0;
        public const double HthpBackupCop = 2.5;
        public const double HthpScenarioBMwTh = 8.5;
        public const double HthpCopMin = 4.0;
        public const double HthpCopMax = 6.0;
        public const double HthpCopCarnot = 9.95;
        public const double HthpScenarioBLcohAddEurMWh = 33.0;
        public const double SummerSurplusMWhTh = 44816.0;
        public const double SummerSurplus75CMWhTh = 35852.0;
        public const double DirectHeatPriceEurMWh = 95.0;
        public const double OrcMaxKwE = 400.0;
        public const double OrcEtaCarnotPct = 17.2;
        public const double OrcEffMin = 0.072;
        public const double OrcEffMax = 0.083;
        public const double OrcEffNominal = 0.078;
        public const double OrcOutputMinMWhYr = 2595.0;
        public const double OrcOutputMaxMWhYr = 2966.0;
        public const double OrcValueEurMWh = 10.0;
        // Removed Draft 3.2 legacy constants kept at 0.0 for compile safety
        public const double TcesCapacityMWhTh = 0.0;
        public const double TiPtesPowerMwE = 0.0;
        public const double TiPtesEnergyMWhE = 0.0;

        // Hydrology constants
        public const double DublinRainfallMmYr = 772.5;
        public const double RunoffCoeff = 0.80;
        public const double FiltrationEff = 0.90;
        public const double CatchmentM2 = 100000.0;
        public const double AnnualRainYieldM3 = 55620.0;
        public const double DailyRainYieldM3 = 152.0;
        public const double CisternCapacityM3 = 10000.0;
        public const double SeasonalSwingM3 = 3318.0;
        public const double CisternMinReserveM3 = 6700.0;
        public const double DroughtReserveDays = 44.0;
        public const double DailyWaterDemandM3 = 6700.0 / 44.0;
        public const double UpwMakeupMaxM3Yr = 3265.0;
        public const double AvoidedPotableMinM3Yr = 157680.0;
        public const double AvoidedPotableMaxM3Yr = 175200.0;
        public const double AvoidedPotableWaterM3Yr = 166440.0;
        public const double UfKwhM3Max = 0.1;
        public const double McdiKwhM3 = 0.234;
        public const double UltrapureConductivityMaxUsCm = 1.0;
        public const string WaterGradeUpw = "Grade A";
        public const string WaterGradeDomestic = "Grade B";
        public const string WaterGradeIrrigation = "Grade C";

        // Optical constants
        public const double OpticalRingKm = 3.0;
        public const double InterVaultHopKm = 1.0;
        public const double InterVaultRttUs = 8.16;
        public const double InterVaultJitterUs = 1.2;
        public const double VaultAccessKm = 0.25;
        public const double LocalNetRttUs = 3.17;
        public const double FixedFibreE2eUs = 48.2;
        public const double LocalE2eRttUs = 143.2;
        public const double LocalE2eJitterUs = 2.5;
        public const double CloudDistanceKm = 75.0;
        public const double CloudNetRttUs = 3135.0;
        public const double CloudTransportRttMs = 7.64;
        public const double CloudFixedFibreMs = 6.34;
        public const double LocalBreakoutPct = 87.34;
        public const double TrafficTotalTbps = 20.0;
        public const double TrafficLocalTbps = 17.47;
        public const double SwitchingPowerKw = 0.87;
        public const double SwitchingAnnualMWh = 7.7;
        public const double WanPowerSavedMWhYr = 455.0;
        public const double SdnEfficiencyFactor = 70.1;
        public const double PinnedItPct = 15.0;
        public const double FlexibleItPct = 85.0;
        // Legacy V2 compatibility constants
        public const double VaultToPodNetRttUs = 3.17;
        public const double CloudControlLoopMs = 90.0;
        public const double PodSpeedKmh = 50.0;

        // Financial & Carbon constants
        public const double CapexTotalM = 136.7;
        public const double CapexTotalExactM = 136.66;
        public const double CapexDistrictM = 57.31;
        public const double CapexUtilityM = 57.31;
        public const double CapexDcOperatorM = 79.35;
        public const double CapexCruPvBessM = 15.30;
        public const double CounterfactualCapexM = 215.59;
        public const double CapexSavingsM = 78.93;
        public const double RevenueAnnualM = 21.77;
        public const double OpexAnnualM = 2.16;
        public const double EbitdaAnnualM = 19.6;
        public const double EbitdaExactM = 19.61;
        public const double EbitdaUtilityM = 3.64;
        public const double EbitdaOperatorM = 15.97;
        public const double Repex30YrM = 25.70;
        public const double SimplePaybackYr = 7.0;
        public const double IrrPct = 13.7;
        public const double Npv4PctM = 189.0;
        public const double DiscountedPayback4PctYr = 7.2;
        public const double Npv8PctM = 77.0;
        public const double DiscountedPayback8PctYr = 8.9;
        public const double StressIrrPct = 4.3;
        public const double Case1CapexM = 57.31;
        public const double Case1EbitdaAnnualM = 3.64;
        public const double Case1LcohNetEurMWh = 93.2;
        public const double Case1LcohGrossEurMWh = 114.5;
        public const double Case1Npv4PctM = 1.14;
        public const double Case1Npv8PctM = -18.69;
        public const double Case1IrrPct = 4.2;
        public const double Case1PaybackYr = 15.8;
        public const double Case1Grant30IrrPct = 7.5;
        public const double Case1Grant30LcohEurMWh = 68.0;
        public const double HomeBillUsciEurYr = 536.0;
        public const double HomeBillGasEurYr = 1001.0;
        public const double HomeBillAshpEurYr = 1691.0;
        public const double SocietalTco30YrM = 520.0;
        public const double GasTco30YrM = 826.0;
        public const double AshpTco30YrM = 936.0;
        public const double AvoidedHeatingCo2MinTonYr = 7230.0;
        public const double AvoidedHeatingCo2MaxTonYr = 7270.0;
        public const double AvoidedHeatingCo2TonYr = 7250.0;
        public const double AvoidedPueCo2MinTonYr = 7780.0;
        public const double AvoidedPueCo2MaxTonYr = 14700.0;
        public const double AvoidedPueCo2TonYr = 11240.0;
        public const double AvoidedPueEnergyMWhYr = 47742.0;
        public const double TotalAvoidedCo2TonYr = 18490.0;
        public const double ResidualDcGridCo2MinTonYr = 12707.0;
        public const double ResidualDcGridCo2MaxTonYr = 24011.0;
        public const double EmbodiedCemITon = 4628.0;
        public const double EmbodiedGgbsTon = 4178.0;
        public const double EmbodiedLc3Ton = 3908.0;

        // Survey constants (N=105 cleaned, 109 raw)
        public static readonly SurveyStats SurveyData = new SurveyStats
        {
            SampleSize = 105,
            RawSampleSize = 109,
            DcComfortScore = 3.20,
            DcComfortPosNeutralPct = 64.4,
            DcComfortPosPct = 47.1,
            DcComfortNeutralPct = 17.3,
            DcComfortLowPct = 35.6,
            DcComfortApartments = 3.92,
            DcComfortStudents = 3.80,
            DcComfortHouses = 2.87,
            RecycledWaterScore = 3.87,
            RecycledWaterPosPct = 72.8,
            PriorityCheapestBillPct = 42.6,
            PriorityReliabilityPct = 33.0,
            PriorityCombinedPct = 75.6,
            TopConcernNoiseVibrationPct = 35.1,
            TopConcernFirePct = 26.6,
            TopConcernWaterPct = 26.6,
            TopThreeConcernsCombinedPct = 88.3
        };

        public static readonly ScenarioPreset[] ScenarioList;
        private static readonly Dictionary<string, ScenarioPreset> ScenarioMap;
        private static readonly Dictionary<string, SubsystemInfo> SubsystemMap;
        private static readonly string[] SubsystemKeyList;

        static PhysicsEngine()
        {
            ScenarioList = BuildScenarios();
            ScenarioMap = new Dictionary<string, ScenarioPreset>(StringComparer.OrdinalIgnoreCase);
            for (int i = 0; i < ScenarioList.Length; i++)
            {
                ScenarioMap[ScenarioList[i].Id] = ScenarioList[i];
            }

            SubsystemMap = BuildSubsystems();
            SubsystemKeyList = new string[SubsystemMap.Count];
            SubsystemMap.Keys.CopyTo(SubsystemKeyList, 0);
        }

        private static ScenarioPreset[] BuildScenarios()
        {
            return new ScenarioPreset[]
            {
                new ScenarioPreset
                {
                    Id = "nominal",
                    Label = "Nominal 2045 Design",
                    ShortLabel = "Nominal 2045",
                    Badge = "100% IT · 10°C",
                    Description = "Full 10.0 MW IT load at 98% capture (85,848 MWh_th/yr), Dublin mean 10°C ambient, 209.2% net (228.2% gross) heat coverage over 30 km EN 253 70/35°C ring.",
                    Params = new SimState
                    {
                        ScenarioId = "nominal",
                        Utilization = 1.0,
                        HeatCaptureEff = 0.98,
                        AmbientTempC = 10.0,
                        RainfallMultiplier = 1.0,
                        CisternSoc = 0.85,
                        ThermalStoreSoc = 0.70,
                        SdnEnabled = true,
                        VaultFaults = new bool[] { false, false, false, false, false },
                        HthpScenarioB = false,
                        TimeOfDay = 13.5
                    }
                },
                new ScenarioPreset
                {
                    Id = "winter_cold_snap",
                    Label = "Winter Cold Snap (−3°C)",
                    ShortLabel = "Cold Snap −3°C",
                    Badge = "100% IT · −3°C",
                    Description = "Design-day −3°C peak demand (9.52 MW_th + 0.39 MW_th EN 253 pipe loss = 9.91 MW_th) met by 9.80 MW_th waste heat + 0.11 MW_th diurnal store trim.",
                    Params = new SimState
                    {
                        ScenarioId = "winter_cold_snap",
                        Utilization = 1.0,
                        HeatCaptureEff = 0.98,
                        AmbientTempC = -3.0,
                        RainfallMultiplier = 1.2,
                        CisternSoc = 0.90,
                        ThermalStoreSoc = 0.85,
                        SdnEnabled = true,
                        VaultFaults = new bool[] { false, false, false, false, false },
                        HthpScenarioB = false,
                        TimeOfDay = 17.5
                    }
                },
                new ScenarioPreset
                {
                    Id = "winter_stress_60",
                    Label = "Cold Snap + 60% Stress",
                    ShortLabel = "60% Stress −3°C",
                    Badge = "60% IT · HTHP On",
                    Description = "Severe winter −3°C with DC throttled to 60% (5.88 MW_th vs 9.91 MW_th incl. pipe loss). 2,500 m³ store + 8.0 MW_th HTHP cover −4.03 MW_th deficit.",
                    Params = new SimState
                    {
                        ScenarioId = "winter_stress_60",
                        Utilization = 0.60,
                        HeatCaptureEff = 0.98,
                        AmbientTempC = -3.0,
                        RainfallMultiplier = 1.1,
                        CisternSoc = 0.88,
                        ThermalStoreSoc = 0.80,
                        SdnEnabled = true,
                        VaultFaults = new bool[] { false, false, false, false, false },
                        HthpScenarioB = true,
                        TimeOfDay = 19.0
                    }
                },
                new ScenarioPreset
                {
                    Id = "vault_fault_sdn",
                    Label = "Vault 3 Fault + SDN Reroute",
                    ShortLabel = "Vault 3 Fault",
                    Badge = "V3 Fault · SDN",
                    Description = "Vault 3 offline. 3.0 km hollow-core optical ring sustains 87.34% local breakout and SDN shifts 8.0 MW IT load across healthy vaults (70.1× vs EN 253 pumping + loss).",
                    Params = new SimState
                    {
                        ScenarioId = "vault_fault_sdn",
                        Utilization = 0.80,
                        HeatCaptureEff = 0.98,
                        AmbientTempC = 4.0,
                        RainfallMultiplier = 1.0,
                        CisternSoc = 0.82,
                        ThermalStoreSoc = 0.72,
                        SdnEnabled = true,
                        VaultFaults = new bool[] { false, false, true, false, false },
                        HthpScenarioB = false,
                        TimeOfDay = 14.0
                    }
                },
                new ScenarioPreset
                {
                    Id = "summer_exergy",
                    Label = "Summer 3-Tier Surplus Cascade",
                    ShortLabel = "Summer Cascade",
                    Badge = "24°C · Buyers + ORC",
                    Description = "Summer DHW baseload (3.01 MW_th + 0.39 MW_th pipe loss = 3.40 MW_th) leaves 6.40 MW_th surplus routed to Direct Heat Buyers (€95/MWh), 0.4 MW_e PFAS-free ORC (7.2–8.3%), and N+1 dry coolers.",
                    Params = new SimState
                    {
                        ScenarioId = "summer_exergy",
                        Utilization = 1.0,
                        HeatCaptureEff = 0.98,
                        AmbientTempC = 24.0,
                        RainfallMultiplier = 0.6,
                        CisternSoc = 0.75,
                        ThermalStoreSoc = 0.95,
                        SdnEnabled = true,
                        VaultFaults = new bool[] { false, false, false, false, false },
                        HthpScenarioB = false,
                        TimeOfDay = 13.0
                    }
                },
                new ScenarioPreset
                {
                    Id = "dublin_drought",
                    Label = "Dublin 44-Day Drought",
                    ShortLabel = "Dublin Drought",
                    Badge = "0× Rain · 6,700 m³",
                    Description = "Zero rainfall input; closed-loop microfluidic cooling & 10,000 m³ cistern (6,700 m³ minimum reserve) sustain 44-day drought autonomy.",
                    Params = new SimState
                    {
                        ScenarioId = "dublin_drought",
                        Utilization = 1.0,
                        HeatCaptureEff = 0.98,
                        AmbientTempC = 21.0,
                        RainfallMultiplier = 0.0,
                        CisternSoc = 0.67,
                        ThermalStoreSoc = 0.85,
                        SdnEnabled = true,
                        VaultFaults = new bool[] { false, false, false, false, false },
                        HthpScenarioB = false,
                        TimeOfDay = 15.0
                    }
                },
                new ScenarioPreset
                {
                    Id = "conservative_stress",
                    Label = "Conservative (u=0.70, f=0.80)",
                    ShortLabel = "Conservative",
                    Badge = "u=0.70 · f=0.80",
                    Description = "Conservative −3°C stress margin: 70% IT load and 80% capture yield 49,056 MWh_th/yr (119.6% net of 41,033 MWh_th/yr; −4.31 MW_th peak gap covered by store + HTHP).",
                    Params = new SimState
                    {
                        ScenarioId = "conservative_stress",
                        Utilization = 0.70,
                        HeatCaptureEff = 0.80,
                        AmbientTempC = -3.0,
                        RainfallMultiplier = 0.85,
                        CisternSoc = 0.78,
                        ThermalStoreSoc = 0.65,
                        SdnEnabled = true,
                        VaultFaults = new bool[] { false, false, false, false, false },
                        HthpScenarioB = true,
                        TimeOfDay = 11.0
                    }
                }
            };
        }

        public static ScenarioPreset GetPreset(string id)
        {
            if (string.IsNullOrEmpty(id)) return null;
            ScenarioPreset preset;
            if (ScenarioMap.TryGetValue(id, out preset))
            {
                return preset;
            }
            return null;
        }

        public static SimState CreateDefaultState()
        {
            return ScenarioMap["nominal"].Params.Clone();
        }

        public static double Clamp(double val, double min, double max)
        {
            if (val < min) return min;
            if (val > max) return max;
            return val;
        }

        private static bool IsFinite(double v)
        {
            return !double.IsNaN(v) && !double.IsInfinity(v);
        }

        public static double ComputeDistrictDemandMw(double ambientTempC)
        {
            double t = IsFinite(ambientTempC) ? ambientTempC : 10.0;
            double heatingDeltaK = Math.Max(0.0, BalanceTempC - t);
            return DhwBaseloadMw + heatingDeltaK * SpaceHeatSlopeMwPerK;
        }

        public static double ComputeHthpCop(double ambientTempC)
        {
            double t = Clamp(IsFinite(ambientTempC) ? ambientTempC : 10.0, -3.0, 25.0);
            double ratio = (t + 3.0) / 28.0;
            return Clamp(HthpCopMin + ratio * (HthpCopMax - HthpCopMin), HthpCopMin, HthpCopMax);
        }

        private sealed class VaultAllocationResult
        {
            public VaultTelemetry[] Vaults;
            public double TotalItMw;
            public int ActiveVaultCount;
            public int FaultedVaultCount;
            public double ReroutedFromFaultMw;
            public double SdnShiftedMw;
        }

        private static VaultAllocationResult AllocateVaultLoads(double requestedItMw, bool[] vaultFaults, bool sdnEnabled, double heatCaptureEff)
        {
            bool[] faults = new bool[VaultCount];
            List<int> activeIndices = new List<int>(VaultCount);
            int faultCount = 0;

            for (int i = 0; i < VaultCount; i++)
            {
                bool f = (vaultFaults != null && i < vaultFaults.Length) ? vaultFaults[i] : false;
                faults[i] = f;
                if (f) faultCount++;
                else activeIndices.Add(i);
            }

            double maxAvailableMw = activeIndices.Count * VaultCapacityMw;
            double totalItMw = Clamp(requestedItMw, 0.0, maxAvailableMw);
            double[] loads = new double[VaultCount];

            if (activeIndices.Count > 0 && totalItMw > 0.0)
            {
                if (!sdnEnabled)
                {
                    double equalShare = totalItMw / activeIndices.Count;
                    for (int k = 0; k < activeIndices.Count; k++)
                    {
                        int idx = activeIndices[k];
                        loads[idx] = Math.Min(VaultCapacityMw, equalShare);
                    }
                }
                else
                {
                    double remaining = totalItMw;
                    List<int> open = new List<int>(activeIndices);
                    while (open.Count > 0 && remaining > 1e-9)
                    {
                        double weightSum = 0.0;
                        for (int k = 0; k < open.Count; k++)
                        {
                            weightSum += VaultZoneWeights[open[k]];
                        }

                        bool cappedAny = false;
                        double nextRemaining = remaining;
                        List<int> toRemove = new List<int>();

                        for (int k = 0; k < open.Count; k++)
                        {
                            int idx = open[k];
                            double share = nextRemaining * (VaultZoneWeights[idx] / weightSum);
                            double headroom = VaultCapacityMw - loads[idx];
                            if (share >= headroom - 1e-9)
                            {
                                loads[idx] += headroom;
                                remaining -= headroom;
                                toRemove.Add(idx);
                                cappedAny = true;
                            }
                        }

                        for (int k = 0; k < toRemove.Count; k++)
                        {
                            open.Remove(toRemove[k]);
                        }

                        if (!cappedAny)
                        {
                            for (int k = 0; k < open.Count; k++)
                            {
                                int idx = open[k];
                                loads[idx] += remaining * (VaultZoneWeights[idx] / weightSum);
                            }
                            remaining = 0.0;
                        }
                    }
                }
            }

            double equalIfActive = activeIndices.Count > 0 ? totalItMw / activeIndices.Count : 0.0;
            double sdnShiftedMw = 0.0;
            for (int i = 0; i < VaultCount; i++)
            {
                if (!faults[i] && sdnEnabled && loads[i] > equalIfActive)
                {
                    sdnShiftedMw += loads[i] - equalIfActive;
                }
            }

            double nominalPerVault = requestedItMw / VaultCount;
            double reroutedFromFaultMw = Math.Min(totalItMw, faultCount * nominalPerVault);

            VaultTelemetry[] vaults = new VaultTelemetry[VaultCount];
            for (int idx = 0; idx < VaultCount; idx++)
            {
                double itMw = loads[idx];
                double heatMw = itMw * heatCaptureEff;
                double shareOfCap = itMw / VaultCapacityMw;
                vaults[idx] = new VaultTelemetry
                {
                    Id = idx,
                    Name = "Vault " + (idx + 1).ToString(Inv),
                    InspectKey = "vault_" + idx.ToString(Inv),
                    Faulted = faults[idx],
                    ItMw = itMw,
                    HeatMw = heatMw,
                    LoadPct = shareOfCap * 100.0,
                    ZoneWeight = VaultZoneWeights[idx],
                    BufferM3 = BufferPerVaultM3,
                    FlowPrimaryLmin = (PrimaryNominalGrossLmin / VaultCount) * shareOfCap,
                    FlowSecondaryLmin = (SecondaryNominalGrossLmin / VaultCount) * shareOfCap
                };
            }

            return new VaultAllocationResult
            {
                Vaults = vaults,
                TotalItMw = totalItMw,
                ActiveVaultCount = activeIndices.Count,
                FaultedVaultCount = faultCount,
                ReroutedFromFaultMw = reroutedFromFaultMw,
                SdnShiftedMw = sdnShiftedMw
            };
        }

        public static SimResult Compute(SimState inputState)
        {
            SimState src = inputState != null ? inputState : CreateDefaultState();
            SimState s = new SimState();
            s.ScenarioId = string.IsNullOrEmpty(src.ScenarioId) ? "nominal" : src.ScenarioId;
            s.Utilization = Clamp(IsFinite(src.Utilization) ? src.Utilization : 1.0, 0.1, 1.0);
            s.HeatCaptureEff = Clamp(IsFinite(src.HeatCaptureEff) ? src.HeatCaptureEff : 0.98, 0.70, 0.99);
            s.AmbientTempC = Clamp(IsFinite(src.AmbientTempC) ? src.AmbientTempC : 10.0, -10.0, 35.0);
            s.RainfallMultiplier = Clamp(IsFinite(src.RainfallMultiplier) ? src.RainfallMultiplier : 1.0, 0.0, 2.5);
            s.CisternSoc = Clamp(IsFinite(src.CisternSoc) ? src.CisternSoc : 0.85, 0.05, 1.0);
            s.ThermalStoreSoc = Clamp(IsFinite(src.ThermalStoreSoc) ? src.ThermalStoreSoc : 0.70, 0.0, 1.0);
            s.SdnEnabled = src.SdnEnabled;
            s.HthpScenarioB = src.HthpScenarioB;
            double rawTod = IsFinite(src.TimeOfDay) ? src.TimeOfDay : 13.5;
            s.TimeOfDay = ((rawTod % 24.0) + 24.0) % 24.0;
            s.VaultFaults = new bool[VaultCount];
            if (src.VaultFaults != null)
            {
                int len = Math.Min(VaultCount, src.VaultFaults.Length);
                for (int i = 0; i < len; i++) s.VaultFaults[i] = src.VaultFaults[i];
            }

            // 1. Vault allocation & SDN
            double requestedItMw = s.Utilization * TotalItCapacityMw;
            VaultAllocationResult alloc = AllocateVaultLoads(requestedItMw, s.VaultFaults, s.SdnEnabled, s.HeatCaptureEff);
            double totalItMw = alloc.TotalItMw;
            double loadRatio = totalItMw / TotalItCapacityMw;

            // 2. Electrical & BESS
            double grossFacilityMw = totalItMw * Pue;
            double annualGrossMWh = grossFacilityMw * HoursPerYear;
            double daylightPhase = Clamp((s.TimeOfDay - 6.0) / 12.0, 0.0, 1.0);
            double solarElev = (s.TimeOfDay >= 6.0 && s.TimeOfDay <= 18.0) ? Math.Sin(daylightPhase * Math.PI) : 0.0;
            double seasonSolarFactor = Clamp(0.45 + (s.AmbientTempC + 5.0) / 45.0, 0.38, 1.0);
            double rainCloudFactor = Clamp(1.0 - s.RainfallMultiplier * 0.18, 0.55, 1.0);
            double pvOutputMw = PvPeakMw * solarElev * seasonSolarFactor * rainCloudFactor;
            double annualPvMWh = PvAnnualMWh;
            double annualNetGridMWh = Math.Max(0.0, annualGrossMWh - annualPvMWh);

            double bessChargeMw = 0.0;
            double bessDischargeMw = 0.0;
            string bessMode = "Standby";
            if (pvOutputMw > 6.5)
            {
                bessChargeMw = Math.Min(4.0, (pvOutputMw - 6.0) * 0.8);
                bessMode = "Charging (Solar)";
            }
            else if ((s.TimeOfDay >= 17.0 && s.TimeOfDay <= 21.0) || s.AmbientTempC <= -2.0 || alloc.FaultedVaultCount > 0)
            {
                bessDischargeMw = Math.Min(BessPowerMw, grossFacilityMw * 0.35 + (s.AmbientTempC <= -2.0 ? 1.5 : 0.0));
                bessMode = "Discharging (Peak Shave)";
            }

            // 3. Thermal & Hydraulic Flows (EN 253 70/35°C Network)
            double capturedHeatMw = totalItMw * s.HeatCaptureEff;
            double annualCapturedHeatMWh = capturedHeatMw * HoursPerYear;
            double annualCoveragePct = (annualCapturedHeatMWh / AnnualNeedWithLossMWh) * 100.0;
            double annualGrossCoveragePct = (annualCapturedHeatMWh / AnnualDistrictDemandMWh) * 100.0;
            double annualSurplusMWh = Math.Max(0.0, annualCapturedHeatMWh - AnnualNeedWithLossMWh);

            double primaryGrossFlowLmin = PrimaryNominalGrossLmin * loadRatio;
            double primaryGrossFlowLs = primaryGrossFlowLmin / 60.0;
            double primaryNetHeatMw = capturedHeatMw * PrimaryGrossShare;
            double primaryNetFlowLmin = primaryGrossFlowLmin * s.HeatCaptureEff;

            double secondaryGrossFlowLmin = SecondaryNominalGrossLmin * loadRatio;
            double secondaryGrossFlowLs = secondaryGrossFlowLmin / 60.0;
            double secondaryNetHeatMw = capturedHeatMw * SecondaryGrossShare;
            double secondaryNetFlowLmin = secondaryGrossFlowLmin * s.HeatCaptureEff;

            double pipeLossMw = RingLossMw;
            double districtDemandMw = ComputeDistrictDemandMw(s.AmbientTempC);
            double grossDemandWithLossMw = districtDemandMw + pipeLossMw;
            double annualisedDemandMWh = districtDemandMw * HoursPerYear;
            double netThermalBalanceMw = capturedHeatMw - grossDemandWithLossMw;
            double ringPumpingKw = TotalPumpingAvgKw * loadRatio * (s.SdnEnabled ? 1.0 : 1.45);

            // 4. 3-Tier Summer Surplus Cascade vs Cold-Snap Deficit Coverage
            double surplusMw = 0.0;
            double deficitMw = 0.0;
            double thermalStoreChargeMw = 0.0;
            double thermalStoreDischargeMw = 0.0;
            double directHeatBuyersMw = 0.0;
            double orcThermalInputMw = 0.0;
            double orcOutputKw = 0.0;
            double dryCoolerRejectionMw = 0.0;
            double hthpThermalOutputMw = 0.0;
            double hthpElectricalMw = 0.0;
            double unmetThermalDeficitMw = 0.0;
            double hthpCop = ComputeHthpCop(s.AmbientTempC);

            if (netThermalBalanceMw >= 0.0)
            {
                surplusMw = netThermalBalanceMw;
                thermalStoreChargeMw = s.ThermalStoreSoc < 0.95 ? Math.Min(surplusMw, 1.0) : 0.0;
                double rem1 = surplusMw - thermalStoreChargeMw;
                directHeatBuyersMw = Math.Min(rem1 * 0.25, 1.25);
                double rem2 = rem1 - directHeatBuyersMw;
                double orcMaxThermalMw = OrcMaxKwE / (1000.0 * OrcEffNominal);
                orcThermalInputMw = Math.Min(rem2, orcMaxThermalMw);
                orcOutputKw = Math.Min(OrcMaxKwE, orcThermalInputMw * 1000.0 * OrcEffNominal);
                dryCoolerRejectionMw = Math.Max(0.0, rem2 - orcThermalInputMw);
            }
            else
            {
                deficitMw = -netThermalBalanceMw;
                thermalStoreDischargeMw = s.ThermalStoreSoc > 0.05 ? Math.Min(deficitMw * 0.45, 4.0) : 0.0;
                hthpThermalOutputMw = Math.Min(HthpMaxMwTh, Math.Max(0.0, deficitMw - thermalStoreDischargeMw));
                hthpElectricalMw = hthpThermalOutputMw / hthpCop;
                unmetThermalDeficitMw = Math.Max(0.0, deficitMw - thermalStoreDischargeMw - hthpThermalOutputMw);
            }

            double netGridDrawMw = Math.Max(
                0.0,
                grossFacilityMw + hthpElectricalMw + ringPumpingKw / 1000.0 - pvOutputMw - orcOutputKw / 1000.0 - bessDischargeMw + bessChargeMw
            );

            // 5. Hydrological Loop (10 ha inert roofs, 10,000 m³ cistern, 44-day reserve)
            double annualHarvestPer100kM3 =
                DublinRainfallMmYr * s.RainfallMultiplier * 0.001 * 100000.0 * RunoffCoeff * FiltrationEff;
            double annualRainHarvestM3 =
                DublinRainfallMmYr * s.RainfallMultiplier * 0.001 * CatchmentM2 * RunoffCoeff * FiltrationEff;
            double dailyHarvestM3 = annualRainHarvestM3 / 365.0;
            double cisternVolumeM3 = CisternCapacityM3 * s.CisternSoc;
            double droughtAutonomyDays = cisternVolumeM3 / DailyWaterDemandM3;
            double fullTankAutonomyDays = CisternCapacityM3 / DailyWaterDemandM3;

            // 6. Optical Ring & SDN Telemetry
            double activeLocalE2eRttUs =
                alloc.FaultedVaultCount > 0
                    ? LocalE2eRttUs + InterVaultRttUs * alloc.FaultedVaultCount
                    : LocalE2eRttUs;
            double podSpeedMs = PodSpeedKmh / 3.6;
            double localBlindTravelMm = podSpeedMs * (activeLocalE2eRttUs * 1e-6) * 1000.0;
            double cloudBlindTravelM = podSpeedMs * (CloudControlLoopMs / 1000.0);
            double wanPowerSavedMWhYr = WanPowerSavedMWhYr * loadRatio;

            // 7. Carbon & Financials
            double avoidedHeatingCo2TonYr =
                AvoidedHeatingCo2TonYr * Math.Min(1.0, annualCapturedHeatMWh / AnnualNeedWithLossMWh);
            double avoidedPueCo2TonYr = AvoidedPueCo2TonYr * loadRatio;
            double totalAvoidedCo2TonYr = avoidedHeatingCo2TonYr + avoidedPueCo2TonYr;
            double residualDcCo2MinTonYr = ResidualDcGridCo2MinTonYr * loadRatio;
            double residualDcCo2MaxTonYr = ResidualDcGridCo2MaxTonYr * loadRatio;

            return new SimResult
            {
                Inputs = s,
                Vaults = alloc.Vaults,
                Electrical = new ElectricalTelemetry
                {
                    TotalItMw = totalItMw,
                    RequestedItMw = requestedItMw,
                    ActiveVaultCount = alloc.ActiveVaultCount,
                    FaultedVaultCount = alloc.FaultedVaultCount,
                    Pue = Pue,
                    GrossFacilityMw = grossFacilityMw,
                    AnnualGrossMWh = annualGrossMWh,
                    PvOutputMw = pvOutputMw,
                    AnnualPvMWh = annualPvMWh,
                    AnnualNetGridMWh = annualNetGridMWh,
                    BessChargeMw = bessChargeMw,
                    BessDischargeMw = bessDischargeMw,
                    BessMode = bessMode,
                    NetGridDrawMw = netGridDrawMw
                },
                Thermal = new ThermalTelemetry
                {
                    HeatCaptureEff = s.HeatCaptureEff,
                    CapturedHeatMw = capturedHeatMw,
                    AnnualCapturedHeatMWh = annualCapturedHeatMWh,
                    AnnualCoveragePct = annualCoveragePct,
                    AnnualGrossCoveragePct = annualGrossCoveragePct,
                    AnnualSurplusMWh = annualSurplusMWh,
                    PipeLossMw = pipeLossMw,
                    GrossDemandWithLossMw = grossDemandWithLossMw,
                    PrimaryGrossFlowLmin = primaryGrossFlowLmin,
                    PrimaryGrossFlowLs = primaryGrossFlowLs,
                    PrimaryNetHeatMw = primaryNetHeatMw,
                    PrimaryNetFlowLmin = primaryNetFlowLmin,
                    SecondaryGrossFlowLmin = secondaryGrossFlowLmin,
                    SecondaryGrossFlowLs = secondaryGrossFlowLs,
                    SecondaryNetHeatMw = secondaryNetHeatMw,
                    SecondaryNetFlowLmin = secondaryNetFlowLmin,
                    DistrictDemandMw = districtDemandMw,
                    AnnualisedDemandMWh = annualisedDemandMWh,
                    NetThermalBalanceMw = netThermalBalanceMw,
                    SurplusMw = surplusMw,
                    DeficitMw = deficitMw,
                    ThermalStoreSoc = s.ThermalStoreSoc,
                    ThermalStoreEnergyMWh = ThermalStoreMWh * s.ThermalStoreSoc,
                    ThermalStoreChargeMw = thermalStoreChargeMw,
                    ThermalStoreDischargeMw = thermalStoreDischargeMw,
                    DirectHeatBuyersMw = directHeatBuyersMw,
                    OrcThermalInputMw = orcThermalInputMw,
                    OrcOutputKw = orcOutputKw,
                    DryCoolerRejectionMw = dryCoolerRejectionMw,
                    HthpThermalOutputMw = hthpThermalOutputMw,
                    HthpElectricalMw = hthpElectricalMw,
                    HthpCop = hthpCop,
                    ScenarioBActive = s.HthpScenarioB,
                    UnmetThermalDeficitMw = unmetThermalDeficitMw,
                    RingPumpingKw = ringPumpingKw,
                    TcesChargeMw = 0.0,
                    TiPtesChargeMw = 0.0,
                    TiPtesElectricEqMw = 0.0,
                    MofChillerMw = 0.0,
                    MofCoolingMw = 0.0
                },
                Hydrology = new HydrologyTelemetry
                {
                    RainfallMultiplier = s.RainfallMultiplier,
                    EffectiveRainfallMmYr = DublinRainfallMmYr * s.RainfallMultiplier,
                    AnnualHarvestPer100kM3 = annualHarvestPer100kM3,
                    AnnualRainHarvestM3 = annualRainHarvestM3,
                    DailyHarvestM3 = dailyHarvestM3,
                    CisternSoc = s.CisternSoc,
                    CisternVolumeM3 = cisternVolumeM3,
                    CisternCapacityM3 = CisternCapacityM3,
                    MinReserveM3 = CisternMinReserveM3,
                    DroughtAutonomyDays = droughtAutonomyDays,
                    FullTankAutonomyDays = fullTankAutonomyDays,
                    UpwMakeupMaxM3Yr = UpwMakeupMaxM3Yr,
                    UpwGrade = WaterGradeUpw,
                    AvoidedPotableWaterM3Yr = AvoidedPotableWaterM3Yr
                },
                Optical = new OpticalTelemetry
                {
                    SdnEnabled = s.SdnEnabled,
                    SdnEfficiencyFactor = SdnEfficiencyFactor,
                    SdnShiftedMw = alloc.SdnShiftedMw,
                    ReroutedFromFaultMw = alloc.ReroutedFromFaultMw,
                    LocalNetRttUs = LocalNetRttUs,
                    InterVaultRttUs = InterVaultRttUs,
                    LocalFixedFibreE2eUs = FixedFibreE2eUs,
                    ActiveLocalE2eRttUs = activeLocalE2eRttUs,
                    CloudNetRttUs = CloudNetRttUs,
                    CloudTransportRttMs = CloudTransportRttMs,
                    CloudFixedFibreRttMs = CloudFixedFibreMs,
                    LocalBreakoutPct = LocalBreakoutPct,
                    RingSwitchingKw = SwitchingPowerKw,
                    WanPowerSavedMWhYr = wanPowerSavedMWhYr,
                    LocalBlindTravelMm = localBlindTravelMm,
                    CloudControlLoopMs = CloudControlLoopMs,
                    CloudBlindTravelM = cloudBlindTravelM
                },
                Financial = new FinancialTelemetry
                {
                    CapexTotalM = CapexTotalM,
                    CapexTotalExactM = CapexTotalExactM,
                    CapexDistrictM = CapexDistrictM,
                    CapexUtilityM = CapexUtilityM,
                    CapexDcOperatorM = CapexDcOperatorM,
                    CapexCruPvBessM = CapexCruPvBessM,
                    CounterfactualCapexM = CounterfactualCapexM,
                    CapexSavingsM = CapexSavingsM,
                    RevenueAnnualM = RevenueAnnualM,
                    OpexAnnualM = OpexAnnualM,
                    EbitdaAnnualM = EbitdaAnnualM,
                    EbitdaExactM = EbitdaExactM,
                    EbitdaUtilityM = EbitdaUtilityM,
                    EbitdaOperatorM = EbitdaOperatorM,
                    Repex30YrM = Repex30YrM,
                    SimplePaybackYr = SimplePaybackYr,
                    IrrPct = IrrPct,
                    Npv4PctM = Npv4PctM,
                    DiscountedPayback4PctYr = DiscountedPayback4PctYr,
                    Npv8PctM = Npv8PctM,
                    DiscountedPayback8PctYr = DiscountedPayback8PctYr,
                    StressIrrPct = StressIrrPct,
                    Case1CapexM = Case1CapexM,
                    Case1EbitdaAnnualM = Case1EbitdaAnnualM,
                    Case1LcohNetEurMWh = Case1LcohNetEurMWh,
                    Case1LcohGrossEurMWh = Case1LcohGrossEurMWh,
                    Case1Npv4PctM = Case1Npv4PctM,
                    Case1Npv8PctM = Case1Npv8PctM,
                    Case1IrrPct = Case1IrrPct,
                    Case1PaybackYr = Case1PaybackYr,
                    Case1Grant30IrrPct = Case1Grant30IrrPct,
                    Case1Grant30LcohEurMWh = Case1Grant30LcohEurMWh,
                    HomeBillUsciEurYr = HomeBillUsciEurYr,
                    HomeBillGasEurYr = HomeBillGasEurYr,
                    HomeBillAshpEurYr = HomeBillAshpEurYr,
                    SocietalTco30YrM = SocietalTco30YrM,
                    GasTco30YrM = GasTco30YrM,
                    AshpTco30YrM = AshpTco30YrM,
                    AvoidedHeatingCo2TonYr = avoidedHeatingCo2TonYr,
                    AvoidedPueCo2TonYr = avoidedPueCo2TonYr,
                    AvoidedPueEnergyMWhYr = AvoidedPueEnergyMWhYr,
                    TotalAvoidedCo2TonYr = totalAvoidedCo2TonYr,
                    ResidualDcGridCo2MinTonYr = residualDcCo2MinTonYr,
                    ResidualDcGridCo2MaxTonYr = residualDcCo2MaxTonYr,
                    EmbodiedCemITon = EmbodiedCemITon,
                    EmbodiedGgbsTon = EmbodiedGgbsTon,
                    EmbodiedLc3Ton = EmbodiedLc3Ton
                },
                Survey = SurveyData
            };
        }

        public static SubsystemInfo GetSubsystemInfo(string key)
        {
            if (string.IsNullOrEmpty(key)) return null;
            SubsystemInfo info;
            if (SubsystemMap.TryGetValue(key, out info))
            {
                return info;
            }
            return null;
        }

        public static string[] GetAllSubsystemKeys()
        {
            string[] copy = new string[SubsystemKeyList.Length];
            Array.Copy(SubsystemKeyList, copy, SubsystemKeyList.Length);
            return copy;
        }

        private static KeyValuePair<string, string> Kv(string k, string v)
        {
            return new KeyValuePair<string, string>(k, v);
        }

        private static string Fmt(string format, params object[] args)
        {
            return string.Format(Inv, format, args);
        }

        private static SubsystemInfo MakeVaultInspector(int idx)
        {
            string key = "vault_" + idx.ToString(Inv);
            return new SubsystemInfo(
                key,
                Fmt("Subterranean AI Vault {0} (2.0 MW)", idx + 1),
                "Level −4 Bedrock · 11-Barrier Plaza Vault",
                "Reinforced-concrete Level −4 vault (25 × 16 × 6 m = 400 m², 8–12 m depth) beneath car-free public plazas. Protected by 11 safety and acoustic barriers including floating concrete slab on elastomeric rubber bearings, 1.0 m perimeter trench, grounded copper EMF mesh, and <110 dB low-pressure water-mist suppression.",
                new string[]
                {
                    "2.0 MW IT (8 × 250 kW racks) · 800 VDC busways (HTS optional) · PUE 1.015",
                    "43.0 m³ 15-min vault buffer tank (215 m³ total) + EN 1717 UPW air-gap tank",
                    "In-silicon microfluidic cooling: 75°C primary / 45°C secondary",
                    "1.00 km NANF Hollow-Core Fibre ring hop (8.16 μs RTT)"
                },
                delegate(SimResult sim)
                {
                    VaultTelemetry v = sim.Vaults[idx];
                    return new List<KeyValuePair<string, string>>
                    {
                        Kv("Status", v.Faulted ? "FAULTED (OFFLINE)" : "ONLINE (NOMINAL)"),
                        Kv("IT Load", Fmt("{0:F2} / 2.00 MW ({1:F0}%)", v.ItMw, v.LoadPct)),
                        Kv("Captured Heat", Fmt("{0:F2} MW_th", v.HeatMw)),
                        Kv("75°C Primary Flow", Fmt("{0:F1} L/min", v.FlowPrimaryLmin)),
                        Kv("Zone Thermal Weight", Fmt("{0:F0}%", v.ZoneWeight * 100.0))
                    };
                }
            );
        }

        private static Dictionary<string, SubsystemInfo> BuildSubsystems()
        {
            Dictionary<string, SubsystemInfo> map = new Dictionary<string, SubsystemInfo>(StringComparer.OrdinalIgnoreCase);

            for (int i = 0; i < VaultCount; i++)
            {
                SubsystemInfo vi = MakeVaultInspector(i);
                map[vi.Key] = vi;
            }

            map["energy_centre"] = new SubsystemInfo(
                "energy_centre",
                "Civic Energy Centre Superblock (5.0 ha)",
                "District Thermal & Grid Hub",
                "Dedicated 5.0 ha civic utility compound housing the 2,500 m³ pressurised thermal store, 8.0 MW_th backup heat pump bank, 0.4 MW_e PFAS-free micro-ORC, N+1 dry coolers, 8 MW / 32 MWh LFP BESS yard, and water filtration plant.",
                new string[]
                {
                    "EN 253 70/35°C interface (30 km network, 13.0 W/m loss = 0.39 MW)",
                    "2,500 m³ thermal store (91.4 MWh usable) + 8.0 MW_th backup heat pumps",
                    "0.4 MW_e PFAS-free ORC + N+1 dry coolers (zero cooling towers)"
                },
                delegate(SimResult sim)
                {
                    return new List<KeyValuePair<string, string>>
                    {
                        Kv("Captured Waste Heat", Fmt("{0:F2} MW_th", sim.Thermal.CapturedHeatMw)),
                        Kv("Demand (incl. 0.39 MW loss)", Fmt("{0:F2} MW_th", sim.Thermal.GrossDemandWithLossMw)),
                        Kv("Net Coverage (Gross)", Fmt("{0:F1}% ({1:F1}%)", sim.Thermal.AnnualCoveragePct, sim.Thermal.AnnualGrossCoveragePct)),
                        Kv("BESS Dispatch", sim.Electrical.BessMode)
                    };
                }
            );

            map["thermal_store"] = new SubsystemInfo(
                "thermal_store",
                "2,500 m³ Pressurised Thermal Store (ΔT = 35 K)",
                "Loop 2 · Thermal Buffering",
                "Insulated pressurised stratified water tank (ΔT = 35 K, 101.6 MWh gross / 91.4 MWh usable, 15 h winter-average carry) buffering diurnal swings and −3°C cold-snap peaks alongside the 8.0 MW_th backup HTHPs.",
                new string[]
                {
                    "Volume: 2,500 m³ pressurised steel/RC tank (ΔT = 35 K)",
                    "Capacity: 101.6 MWh gross / 91.4 MWh usable (15 h carry)",
                    "Combined >48 h peak resilience with 8.0 MW_th backup heat pumps"
                },
                delegate(SimResult sim)
                {
                    return new List<KeyValuePair<string, string>>
                    {
                        Kv("State of Charge", Fmt("{0:F0}% ({1:F1} MWh_th)", sim.Thermal.ThermalStoreSoc * 100.0, sim.Thermal.ThermalStoreEnergyMWh)),
                        Kv("Charge Rate", Fmt("{0:F2} MW_th", sim.Thermal.ThermalStoreChargeMw)),
                        Kv("Discharge Rate", Fmt("{0:F2} MW_th", sim.Thermal.ThermalStoreDischargeMw))
                    };
                }
            );

            map["hthp_bank"] = new SubsystemInfo(
                "hthp_bank",
                "8.0 MW_th Natural-Refrigerant Backup HTHP Bank",
                "Loop 2 · Peaking & Scenario B",
                "Backup air-source heat pumps (8.0 MW_th, COP 2.5) and Scenario B 45°C → 75°C fallback upgrade (~8.5 MW_th, COP 4.0–6.0, +€33/MWh LCOH) guaranteeing >48 h cold-snap resilience.",
                new string[]
                {
                    "Backup capacity: 8.0 MW_th (COP 2.5) for >48 h peak resilience",
                    "Scenario B fallback (40°C → 75°C): COP 4.0–6.0 (Carnot 9.95, +€33/MWh)",
                    "Covers −4.31 MW_th cautious peak gap at −3°C (u=0.70, f=0.80)"
                },
                delegate(SimResult sim)
                {
                    return new List<KeyValuePair<string, string>>
                    {
                        Kv("Thermal Output", Fmt("{0:F2} MW_th", sim.Thermal.HthpThermalOutputMw)),
                        Kv("Electrical Draw", Fmt("{0:F2} MW_e", sim.Thermal.HthpElectricalMw)),
                        Kv("Operating COP", Fmt("{0:F2}", sim.Thermal.HthpCop)),
                        Kv("Scenario B Fallback", sim.Thermal.ScenarioBActive ? "Armed (45°C → 75°C)" : "Standby")
                    };
                }
            );

            map["direct_heat_buyers"] = new SubsystemInfo(
                "direct_heat_buyers",
                "Tier 1 Direct 70–75°C Heat Buyers (€95/MWh)",
                "3-Tier Summer Surplus Cascade · Tier 1",
                "Industrial, commercial, leisure pool, laundry, greenhouse, and adsorption-cooling offtakers purchasing high-exergy 70–75°C surplus heat directly before power conversion.",
                new string[]
                {
                    "Tariff: €95/MWh direct thermal offtake",
                    "Priority Tier #1 of 44,816 MWh_th/yr surplus (35,852 MWh @ 75°C)",
                    "Feeds swimming pools, commercial laundries & greenhouses"
                },
                delegate(SimResult sim)
                {
                    return new List<KeyValuePair<string, string>>
                    {
                        Kv("Active Buyer Offtake", Fmt("{0:F2} MW_th", sim.Thermal.DirectHeatBuyersMw)),
                        Kv("Total Surplus Available", Fmt("{0:F2} MW_th", sim.Thermal.SurplusMw)),
                        Kv("Annual Surplus Pool", Fmt("{0:F0} MWh_th/yr", sim.Thermal.AnnualSurplusMWh))
                    };
                }
            );

            map["micro_orc"] = new SubsystemInfo(
                "micro_orc",
                "0.4 MW_e (400 kW_e) PFAS-Free Micro-ORC Skid",
                "3-Tier Summer Surplus Cascade · Tier 2",
                "PFAS-free Organic Rankine Cycle turbine converting residual 75°C surplus heat into clean electricity at 7.2–8.3% efficiency (2.60–2.97 GWh_e/yr, ~€10/MWh thermal value, +€0.35M/yr revenue).",
                new string[]
                {
                    "Rated output: 400 kW_e (0.4 MW_e) PFAS-free working fluid",
                    "Thermal efficiency: 7.2–8.3% (17.2% Carnot limit, 7.8% nominal)",
                    "Annual generation: 2,595–2,966 MWh_e/yr (+€3.5M NPV)"
                },
                delegate(SimResult sim)
                {
                    return new List<KeyValuePair<string, string>>
                    {
                        Kv("Thermal Input", Fmt("{0:F2} MW_th", sim.Thermal.OrcThermalInputMw)),
                        Kv("Electrical Generation", Fmt("{0:F1} kW_e", sim.Thermal.OrcOutputKw)),
                        Kv("Rated Cap", "400.0 kW_e")
                    };
                }
            );

            map["dry_coolers"] = new SubsystemInfo(
                "dry_coolers",
                "N+1 Low-Noise Dry Coolers (Tier 3 Backup)",
                "3-Tier Summer Surplus Cascade · Tier 3",
                "Zero-evaporation dry heat rejection bank handling residual thermal surplus (€0/MWh) after Direct Heat Buyers and the 400 kW_e Micro-ORC are saturated—avoiding 157,680–175,200 m³/yr of potable tower water.",
                new string[]
                {
                    "Zero evaporative water loss (saves 157,680–175,200 m³/yr potable)",
                    "Tier #3 N+1 acoustic-shrouded rejection backup (€0/MWh)"
                },
                delegate(SimResult sim)
                {
                    return new List<KeyValuePair<string, string>>
                    {
                        Kv("Heat Rejected", Fmt("{0:F2} MW_th", sim.Thermal.DryCoolerRejectionMw)),
                        Kv("Avoided Potable Water", Fmt("{0:N0} m³/yr", sim.Hydrology.AvoidedPotableWaterM3Yr))
                    };
                }
            );

            map["filtration_plant"] = new SubsystemInfo(
                "filtration_plant",
                "Civic Rainwater & 3-Stage Grade A UPW Plant",
                "Loop 3 · Hydrological & Purification Hub",
                "Integrated filtration facility pairing the 10,000 m³ baffled concrete rainwater cistern with 3-stage Grade A UPW polishing (UF + MCDI + Mixed-Bed/UV-C/BDD) and EN 1717 Type AA/AB physical air-gap separation.",
                new string[]
                {
                    "10 ha inert roofs → 55,620 m³/yr (152 m³/day), 6,700 m³ min (44-day reserve)",
                    "Grade A UPW (≤3,265 m³/yr, <5.9% yield) · Grade B toilets · Grade C parks",
                    "EN 1717 Type AA/AB physical air-gap separation from potable mains"
                },
                delegate(SimResult sim)
                {
                    return new List<KeyValuePair<string, string>>
                    {
                        Kv("Cistern Volume", Fmt("{0:F0} / 10,000 m³ ({1:F0}%)", sim.Hydrology.CisternVolumeM3, sim.Hydrology.CisternSoc * 100.0)),
                        Kv("Drought Autonomy", Fmt("{0:F1} days", sim.Hydrology.DroughtAutonomyDays)),
                        Kv("Annual Rain Harvest", Fmt("{0:F0} m³/yr", sim.Hydrology.AnnualRainHarvestM3)),
                        Kv("UPW Coolant Grade", Fmt("{0} (≤3,265 m³/yr)", sim.Hydrology.UpwGrade))
                    };
                }
            );

            map["rainwater_cistern"] = new SubsystemInfo(
                "rainwater_cistern",
                "10,000 m³ Baffled Concrete Rainwater Cistern",
                "Loop 3 · Hydrological Resilience",
                "Subterranean reinforced-concrete cistern capturing runoff from 10 ha (100,000 m²) of inert PV/slate roofs (Dublin 772.5 mm/yr, C_r=0.80, η_f=0.90 = 55,620 m³/yr), maintaining a 6,700 m³ minimum 44-day drought reserve.",
                new string[]
                {
                    "Capacity: 10,000 m³ (3,318 m³ seasonal swing, 6,700 m³ = 44-day reserve)",
                    "Catchment: 100,000 m² (10 ha) inert roofs → 55,620 m³/yr (152 m³/day)",
                    "Survey (N=105): 3.87/5.00 recycled-water acceptance (72.8% positive)"
                },
                delegate(SimResult sim)
                {
                    return new List<KeyValuePair<string, string>>
                    {
                        Kv("Cistern Volume", Fmt("{0:F0} / 10,000 m³ ({1:F0}%)", sim.Hydrology.CisternVolumeM3, sim.Hydrology.CisternSoc * 100.0)),
                        Kv("Drought Autonomy", Fmt("{0:F1} days (Full: {1:F1} d)", sim.Hydrology.DroughtAutonomyDays, sim.Hydrology.FullTankAutonomyDays)),
                        Kv("Annual Rain Harvest", Fmt("{0:F0} m³/yr", sim.Hydrology.AnnualRainHarvestM3))
                    };
                }
            );

            map["ultrapure_train"] = new SubsystemInfo(
                "ultrapure_train",
                "3-Stage Semiconductor Grade A Ultrapure Water Train",
                "Loop 3 · Microfluidic Polish",
                "Closed-loop Stage 1 Dead-End UF (<0.1 kWh/m³) → Stage 2 MCDI (0.234 kWh/m³, ~85% chemical cut) → Stage 3 Mixed-Bed DI + UV-C LED quartz reactors + BDD/Ti₄O₇ PFAS oxidation delivering Grade A UPW makeup (≤3,265 m³/yr).",
                new string[]
                {
                    "Grade A UPW: ≤ 1.0 μS/cm · 1–18.2 MΩ·cm · ≤ 0.2–1.0 μm · ≤ 1.0 ppm SiO₂",
                    "UF (<0.1 kWh/m³) + MCDI (0.234 kWh/m³) + UV-C + BDD/Ti₄O₇ PFAS cells",
                    "EN 1717 Type AA/AB physical air-gap backflow protection"
                },
                delegate(SimResult sim)
                {
                    return new List<KeyValuePair<string, string>>
                    {
                        Kv("Primary 75°C Loop Flow", Fmt("{0:F1} L/min ({1:F1} L/s)", sim.Thermal.PrimaryGrossFlowLmin, sim.Thermal.PrimaryGrossFlowLs)),
                        Kv("Secondary 45°C Flow", Fmt("{0:F1} L/min ({1:F1} L/s)", sim.Thermal.SecondaryGrossFlowLmin, sim.Thermal.SecondaryGrossFlowLs)),
                        Kv("Quality & Grade", Fmt("{0} · ≤1.0 μS/cm · 1–18.2 MΩ·cm", sim.Hydrology.UpwGrade))
                    };
                }
            );

            map["rooftop_pv"] = new SubsystemInfo(
                "rooftop_pv",
                "12 MW_p Inert Rooftop Solar PV Array (CRU Asset)",
                "Behind-the-Meter Power",
                "District-wide 12.0 MW_p rooftop PV fleet on inert roofs generating 10,956 MWh_e/yr behind the meter to cut net grid import from 88,914 to 77,958 MWh_e/yr.",
                new string[]
                {
                    "Installed capacity: 12.0 MW_p · 10,956 MWh_e/yr yield",
                    "Part of €15.30M CRU/EirGrid LEU compliance package"
                },
                delegate(SimResult sim)
                {
                    return new List<KeyValuePair<string, string>>
                    {
                        Kv("Live PV Generation", Fmt("{0:F2} MW_e", sim.Electrical.PvOutputMw)),
                        Kv("Annual PV Yield", Fmt("{0:N0} MWh_e/yr", sim.Electrical.AnnualPvMWh)),
                        Kv("Net Grid Import", Fmt("{0:F2} MW_e", sim.Electrical.NetGridDrawMw))
                    };
                }
            );

            map["bess_yard"] = new SubsystemInfo(
                "bess_yard",
                "8 MW / 32 MWh LFP Battery Energy Storage (BESS)",
                "CRU / EirGrid Grid Support",
                "4-hour lithium iron phosphate battery yard delivering peak shaving, solar time-shifting, and CRU Large Energy User grid firming.",
                new string[]
                {
                    "Power / Energy: 8.0 MW / 32.0 MWh (4-hour duration)",
                    "Instantaneous vault backup + EirGrid DS3 frequency response"
                },
                delegate(SimResult sim)
                {
                    return new List<KeyValuePair<string, string>>
                    {
                        Kv("Dispatch Mode", sim.Electrical.BessMode),
                        Kv("Charge / Discharge", Fmt("+{0:F2} / −{1:F2} MW_e", sim.Electrical.BessChargeMw, sim.Electrical.BessDischargeMw)),
                        Kv("Facility Gross Load", Fmt("{0:F2} MW_e", sim.Electrical.GrossFacilityMw))
                    };
                }
            );

            map["hero_apartment"] = new SubsystemInfo(
                "hero_apartment",
                "Hero Mid-Rise Passive House Apartment Block",
                "Residential Building Integration · 5–7 Floors",
                "Cutaway Passive House apartment block (15 kWh/m²/yr space heat) with instant Heat Interface Units (70°C supply / 35°C return, ≥60°C tankless DHW), radiant floor loops, purple Grade B rainwater risers, and EN 1717 air-gapped potable kitchen mains.",
                new string[]
                {
                    "Instant HIU (70/35°C, ≥60°C DHW, zero tank) · €536/yr bill (vs €1,001 gas)",
                    "Grade B purple risers (toilets/laundry) + EN 1717 potable kitchen separation",
                    "Inert PV roof catchment feeding rainwater downspouts"
                },
                delegate(SimResult sim)
                {
                    return new List<KeyValuePair<string, string>>
                    {
                        Kv("EN 253 Supply / Return", "70.0°C / 35.0°C"),
                        Kv("District Demand", Fmt("{0:F2} MW_th", sim.Thermal.DistrictDemandMw)),
                        Kv("USCI Home Heat Bill", Fmt("€{0:F0}/yr (vs €{1:F0} gas)", sim.Financial.HomeBillUsciEurYr, sim.Financial.HomeBillGasEurYr))
                    };
                }
            );

            map["hero_house"] = new SubsystemInfo(
                "hero_house",
                "Hero Passive House Townhouse / Detached Home",
                "Residential Building Integration · 2–3 Floors",
                "Exposable Passive House dwelling revealing instant HIU, radiant underfloor heating loops, Grade B laundry/WC purple plumbing, EN 1717 potable air-gap, inert PV roof gutters, and Grade C exterior garden irrigation tap.",
                new string[]
                {
                    "Passive House envelope: 15 kWh/m²/yr space heat + 9.63 kWh/day DHW",
                    "Instant HIU (≥60°C DHW) + radiant UFH + Grade B WC/laundry + Grade C garden tap",
                    "Household bill €536/yr vs €1,001 gas / €1,691 ASHP"
                },
                delegate(SimResult sim)
                {
                    return new List<KeyValuePair<string, string>>
                    {
                        Kv("Ambient Temp", Fmt("{0:F1} °C", sim.Inputs.AmbientTempC)),
                        Kv("District Heat Load", Fmt("{0:F2} MW_th", sim.Thermal.DistrictDemandMw)),
                        Kv("USCI vs ASHP Bill", Fmt("€{0:F0}/yr vs €{1:F0}/yr", sim.Financial.HomeBillUsciEurYr, sim.Financial.HomeBillAshpEurYr))
                    };
                }
            );

            map["microchip_die"] = new SubsystemInfo(
                "microchip_die",
                "3D In-Silicon Microfluidic Die Stack (Fig. 3.6)",
                "Loop 1 · Direct-to-Chip Cooling",
                "880 μm 3D Logic & Memory die stack etched with 50–100 μm branching microchannels and dense micro-pin-fins under a transparent manifold lid, flanked by edge Co-Packaged Optics (CPO) chiplets and backed by a c-BAs substrate + 45°C secondary preheat cold plate.",
                new string[]
                {
                    "Grade A UPW enters at 50°C → exits at 75–80°C (ΔT = 25 K, 80% primary)",
                    "45°C secondary cold plate captures 20% heat (42°C preheat loop)",
                    "Edge CPO optical transceivers on 3.0 km NANF hollow-core fibre ring"
                },
                delegate(SimResult sim)
                {
                    return new List<KeyValuePair<string, string>>
                    {
                        Kv("Primary 75°C Capture", Fmt("{0:F2} MW_th ({1:F1} L/s)", sim.Thermal.PrimaryNetHeatMw, sim.Thermal.PrimaryGrossFlowLs)),
                        Kv("Secondary 45°C Capture", Fmt("{0:F2} MW_th ({1:F1} L/s)", sim.Thermal.SecondaryNetHeatMw, sim.Thermal.SecondaryGrossFlowLs)),
                        Kv("Total IT Heat Capture", Fmt("{0:F0}% ({1:F2} MW_th)", sim.Thermal.HeatCaptureEff * 100.0, sim.Thermal.CapturedHeatMw))
                    };
                }
            );

            map["civic_plaza"] = new SubsystemInfo(
                "civic_plaza",
                "Public Civic Plaza (Over Level −4 Vault)",
                "Acoustic & Social Mitigation",
                "Car-free public square sited directly above a Level −4 vault (25 × 16 m = 400 m² footprint), keeping zero vaults under residential buildings and addressing the #1 survey concern (noise/vibration, 35.1%).",
                new string[]
                {
                    "Zero vaults under residential foundations (5 plazas × 400 m²)",
                    "Survey (N=105): 3.20/5.00 DC comfort (64.4% pos/neutral)",
                    "11-barrier isolation: floating slab on rubber bearings + 1.0 m trench"
                },
                delegate(SimResult sim)
                {
                    return new List<KeyValuePair<string, string>>
                    {
                        Kv("Active Vaults Below", Fmt("{0} / 5 online", sim.Electrical.ActiveVaultCount)),
                        Kv("Max Fire-Mist Noise", "< 110 dB (subterranean isolated)"),
                        Kv("Survey Top Concern Addressed", "Noise/Vibration (35.1%)")
                    };
                }
            );

            map["civic_hub"] = new SubsystemInfo(
                "civic_hub",
                "Schools, Health Centre & Community Hub (15.0 ha)",
                "2045 Circular District Anchor · 3.0 km HCF Ring",
                "4 primary schools, 2 secondary schools, primary health centre, and civic hub served by the 30 km EN 253 70/35°C district heating ring and 3.0 km hollow-core fibre network (telehealth, education, smart-grid fault protection, building telemetry).",
                new string[]
                {
                    "15.0 ha schools/civic + 9.0 ha commercial + 5.0 ha Energy Centre + 25.0 ha parks",
                    "30 km EN 253 70/35°C ring (13.0 W/m loss = 3,421 MWh/yr = 9.1%)",
                    "3.17 μs local net RTT · 48.2 μs fixed fibre · 87.34% local breakout"
                },
                delegate(SimResult sim)
                {
                    return new List<KeyValuePair<string, string>>
                    {
                        Kv("District Thermal Demand", Fmt("{0:F2} MW_th (+0.39 MW loss)", sim.Thermal.DistrictDemandMw)),
                        Kv("EN 253 Pumping Power", Fmt("{0:F1} kW_e", sim.Thermal.RingPumpingKw)),
                        Kv("Net Heat Coverage", Fmt("{0:F1}%", sim.Thermal.AnnualCoveragePct)),
                        Kv("SDN Shift Efficiency", Fmt("{0:F1}×", sim.Optical.SdnEfficiencyFactor))
                    };
                }
            );

            map["residential_district"] = new SubsystemInfo(
                "residential_district",
                "7,500-Home Circular Residential District (20,000 Residents)",
                "180.0 ha Masterplan · 90.0 ha Residential",
                "Mixed-density 2045 Passive House superblock grid (3,095 buildings, 83.3 dph) heated by recovered data-centre waste heat via the 30 km EN 253 70/35°C district network.",
                new string[]
                {
                    "3,300 mid-rise (55 blks) · 1,200 low-rise (40 blks) · 2,100 townhouses · 900 detached",
                    "Demand: 37,612 MWh_th/yr (41,033 MWh_th/yr w/ loss) · 12.0°C balance",
                    "Avoided heating CO₂: 7,230–7,270 t/yr · 30-yr TCO €520M (vs €826M gas)"
                },
                delegate(SimResult sim)
                {
                    return new List<KeyValuePair<string, string>>
                    {
                        Kv("Ambient Temp", Fmt("{0:F1} °C", sim.Inputs.AmbientTempC)),
                        Kv("Total Heat Demand", Fmt("{0:F2} MW_th ({1:F2} w/ loss)", sim.Thermal.DistrictDemandMw, sim.Thermal.GrossDemandWithLossMw)),
                        Kv("Annualised Demand", Fmt("{0:F0} MWh_th/yr", sim.Thermal.AnnualisedDemandMWh)),
                        Kv("Avoided Heating CO₂", Fmt("{0:F0} tCO₂/yr (7,230–7,270)", sim.Financial.AvoidedHeatingCo2TonYr))
                    };
                }
            );

            // Legacy V2 compatibility aliases (removed from Final Report baseline; kept so unstaged C# scenes & CaptureScreenshots never see null)
            map["tces"] = new SubsystemInfo(
                "tces",
                "[Legacy Draft 3.2] TCES (Removed from Final Report)",
                "Deprecated Compatibility Alias",
                "Thermochemical Energy Storage (TCES) was removed from the Final Report 3-tier summer surplus cascade in favour of Direct Heat Buyers (€95/MWh), 0.4 MW_e PFAS-free ORC, and N+1 dry coolers.",
                new string[]
                {
                    "Removed from Final Report baseline (0.00 MW_th active)",
                    "Replaced by Tier 1 Direct 70–75°C Heat Buyers"
                },
                delegate(SimResult sim)
                {
                    return new List<KeyValuePair<string, string>>
                    {
                        Kv("Active Charging", Fmt("{0:F2} MW_th (Removed)", sim.Thermal.TcesChargeMw)),
                        Kv("Tier 1 Direct Buyers", Fmt("{0:F2} MW_th", sim.Thermal.DirectHeatBuyersMw)),
                        Kv("Total Surplus Available", Fmt("{0:F2} MW_th", sim.Thermal.SurplusMw))
                    };
                }
            );

            map["ti_ptes"] = new SubsystemInfo(
                "ti_ptes",
                "[Legacy Draft 3.2] TI-PTES (Removed from Final Report)",
                "Deprecated Compatibility Alias",
                "TI-PTES Carnot battery was removed from the Final Report baseline; grid/thermal buffering is provided by the 2,500 m³ thermal store and 8 MW / 32 MWh LFP BESS.",
                new string[]
                {
                    "Removed from Final Report baseline (0.00 MW_th active)",
                    "Replaced by 2,500 m³ Thermal Store + 8 MW / 32 MWh LFP BESS"
                },
                delegate(SimResult sim)
                {
                    return new List<KeyValuePair<string, string>>
                    {
                        Kv("Thermal Input", Fmt("{0:F2} MW_th (Removed)", sim.Thermal.TiPtesChargeMw)),
                        Kv("Electric Storage Eq.", Fmt("{0:F2} MW_e", sim.Thermal.TiPtesElectricEqMw)),
                        Kv("BESS Status", sim.Electrical.BessMode)
                    };
                }
            );

            map["mof_chiller"] = new SubsystemInfo(
                "mof_chiller",
                "[Legacy Draft 3.2] MOF Chillers (Removed from Final Report)",
                "Deprecated Compatibility Alias",
                "Standalone utility MOF chillers were removed from the Final Report baseline; adsorption cooling is served as an external Tier 1 Direct Heat Buyer (€95/MWh).",
                new string[]
                {
                    "Removed from Final Report baseline (0.00 MW_th active)",
                    "Tier 1 Direct Heat Buyers handle external 70–75°C cooling demand"
                },
                delegate(SimResult sim)
                {
                    return new List<KeyValuePair<string, string>>
                    {
                        Kv("Heat Driven Input", Fmt("{0:F2} MW_th (Removed)", sim.Thermal.MofChillerMw)),
                        Kv("Tier 1 Direct Buyers", Fmt("{0:F2} MW_th", sim.Thermal.DirectHeatBuyersMw))
                    };
                }
            );

            map["autonomous_pods"] = new SubsystemInfo(
                "autonomous_pods",
                "[Legacy Draft 3.2] 3.0 km HCF Ring & Civic Optical Services",
                "Deprecated Compatibility Alias · Optical Ring",
                "Autonomous V2X pods were removed in Final Report §3.8; the 3.0 km NANF Hollow-Core Fibre ring (3.17 μs local net RTT, 48.2 μs fixed fibre E2E, 143.2 μs wireless E2E, 87.34% local breakout) serves telehealth, interactive education, smart-grid fault protection, and real-time building telemetry.",
                new string[]
                {
                    "Local HCF+CPO: 3.17 μs net RTT · 48.2 μs fixed fibre · 143.2 μs wireless E2E",
                    "vs Regional Cloud (75 km): 3,135 μs net · 6.34 ms fibre · 7.64 ms wireless",
                    "87.34% local breakout · 70.1× SDN shifting vs EN 253 pumping + loss"
                },
                delegate(SimResult sim)
                {
                    return new List<KeyValuePair<string, string>>
                    {
                        Kv("Active Wireless E2E RTT", Fmt("{0:F1} μs (3.17 μs net)", sim.Optical.ActiveLocalE2eRttUs)),
                        Kv("Fixed Fibre E2E RTT", Fmt("{0:F1} μs", sim.Optical.LocalFixedFibreE2eUs)),
                        Kv("WAN Energy Saved", Fmt("{0:F0} MWh_e/yr", sim.Optical.WanPowerSavedMWhYr))
                    };
                }
            );

            return map;
        }
    }
}
