# RAKDA Ltd. (Group A-10) — EP2 3D Simulation Engineering Specification
Source of Truth: *RAKDA Ltd. USCI Final Report* (27 Nov 2026) · TCD 1E17 *The Circular City (2045)*

## 1. District Masterplan (180.0 ha · 20,000 Residents · 7,500 Homes)
- **Detached houses (2–3 fl.):** 900 units, 900 bldgs (22.5 ha), 3,200 residents
- **Townhouses / semi-detached (2–3 fl.):** 2,100 units, 2,100 bldgs (30.0 ha), 6,800 residents
- **Low-rise apartments (3–4 fl.):** 1,200 units, 40 blocks (12.0 ha), 3,000 residents
- **Mid-rise apartments (5–7 fl.):** 3,300 units, 55 blocks (22.0 ha), 7,000 residents
- **Total residential:** 7,500 units (60% apartments), 3,095 buildings (90.0 ha net residential, 83.3 dph; 111 dph gross density check at 8,000-home upper bound)
- **Roads, greenways, bus & cycle corridors:** 36.0 ha (20.0%) — car-free interior greenways with perimeter arterial avenues
- **District parks & blue-green corridors:** 25.0 ha (13.9%)
- **Schools & community facilities:** 15.0 ha (8.3%) — 4 primary, 2 secondary, primary health centre, sports hub (15.54 ha gross requirement check)
- **Commercial, retail & Civic Energy Centre:** 14.0 ha (7.8%) — **9.0 ha** commercial/retail + **5.0 ha** dedicated Civic Energy Centre superblock

## 2. Subterranean Data Centre Architecture (10.0 MW IT Load)
- **Layout:** 5 × 2.0 MW subterranean reinforced-concrete Level −4 vaults (**25 × 16 × 6 m** internal = **400 m²** per vault, **2,000 m²** total footprint at 8–12 m depth), sited strictly beneath 5 car-free public civic plazas (zero vaults under residential foundations).
- **11-Barrier Safety & Isolation (Fig. 3.7B / Table 3.6):** (1) raised flood-safe kiosk & stair shaft, (2) watertight steel flood door with raised sill, (3) overhead low-pressure water-mist fire suppression (<110 dB), (4) overhead 800 VDC busways, (5) 8 × 250 kW liquid-cooled racks (40 racks total) with rear microfluidic manifolds + CPO switch, (6) floating concrete slab on elastomeric rubber bearings + 1.0 m perimeter vibration trench, (7) stainless brazed-plate HX + 43.0 m³ vault buffer, (8) vertical EN 253 70/35°C risers + HCF trunk, (9) grounded copper EMF shielding mesh, (10) Grade A UPW EN 1717 physical air-gap top-up tank, and (11) recessed sump pit with twin pumps.
- **Power Delivery & CRU Compliance:** 800 VDC Solid-State Transformers & busways (HTS optional), PUE = **1.015** (**88,914 MWh_e/yr** gross; **77,958 MWh_e/yr** net grid after **10,956 MWh_e/yr** BTM PV). CRU/EirGrid LEU assets: **12.0 MW_p** inert rooftop solar PV + **8 MW / 32 MWh** LFP BESS yard.

## 3. Three-Loop Thermal, Exergy & Hydrological Architecture
- **Loop 1 — Primary In-Silicon Microfluidic Cooling (75°C / ΔT = 25 K):**
  - 98% heat capture at full load → **9.80 MW_th** continuous (**85,848 MWh_th/yr**).
  - Primary 75°C water flow (80% gross basis, 50°C → 75°C, ΔT = 25 K): **4,590 L/min (76.5 L/s)**; net 7.84 MW_th = 4,498.2 L/min.
  - 15-min vault thermal buffers: **215.0 m³** total (**43.0 m³** per vault, ΔT = 10 K).
  - Instant residential Heat Interface Units (HIUs): 70°C supply / 35°C return, tankless DHW ≥ 60°C (zero stored DHW tank).
- **Loop 2 — EN 253 District Heating Network, Storage & 3-Tier Surplus Cascade:**
  - District thermal demand (7,500 Passive House homes @ 15 kWh/m²/yr space + 9.63 kWh/day DHW): **11,250 MWh_th/yr** space + **26,362 MWh_th/yr** DHW = **37,612 MWh_th/yr** (steady DHW baseload **3.01 MW_th**, balance temperature **12.0°C**, 1,213 HDD₁₂, winter avg **5.61 MW_th**; 40,120 MWh_th/yr at 8,000-home upper bound).
  - EN 253:2019 pre-insulated steel twin-pipe ring (**30.0 km**, 70°C supply / 35°C return, 10°C ground, R = 6.53 m·K/W): linear loss **13.0 W/m** (**0.39 MW_th**, **3,421 MWh_th/yr** = **9.1%** of demand) → **41,033 MWh_th/yr** total annual heat need; pumping **259 MWh_e/yr** (21.9 kW primary = 191 MWh/yr + 68 MWh/yr network = **29.6 kW** avg).
  - Coverage & stress margins: Base (**u=1.00, f=0.98**) **85,848 MWh_th/yr** = **209.2% net** (**228.2% gross**); Cautious (**u=0.70, f=0.80**) **49,056 MWh_th/yr** = **119.6% net** (**130.4% gross**); Break-even utilisation **47.8%** (**58.6%** at f=0.80).
  - Design-day **−3.0°C** cold snap: **9.52 MW_th** home peak (**9.91 MW_th** incl. 0.39 MW pipe loss) → **−0.11 MW_th** gap at 100% IT (store-covered); **−4.31 MW_th** gap in cautious mode (**−4.03 MW_th** at 60% IT stress), covered by **2,500 m³** pressurised thermal store (ΔT = 35 K, **101.6 MWh** gross / **91.4 MWh** usable, **15 h** winter-avg carry) + **8.0 MW_th** backup ASHPs (COP 2.5) for **>48 h** peak resilience.
  - Secondary 45°C water flow (20% gross, 42°C preheat, ΔT = 15 K): **1,920 L/min (32.0 L/s)**.
  - Scenario B Fallback (40°C → 75°C HTHP, ~8.5 MW_th): Carnot COP 9.95, practical **COP 4.0–6.0** (+€33/MWh LCOH).
  - **3-Tier Summer Surplus Cascade** (**44,816 MWh_th/yr** total surplus; **35,852 MWh_th/yr** at 75°C):
    1. **Tier 1 — Direct 70–75°C Heat Buyers (€95/MWh):** pools, laundries, greenhouses, adsorption chillers.
    2. **Tier 2 — 0.4 MW_e (400 kW_e) PFAS-Free Micro-ORC:** Carnot 17.2%, **7.2–8.3%** thermal efficiency (**2,595–2,966 MWh_e/yr**, ~€10/MWh value, +€0.35M/yr sales).
    3. **Tier 3 — N+1 Low-Noise Dry Coolers (€0/MWh):** zero-water heat rejection backup.
    *(TCES, TI-PTES, and utility MOF chillers removed from baseline.)*
- **Loop 3 — Rainwater Harvesting & 3-Stage Grade A Ultrapure Water Train:**
  - Dublin Airport rainfall: **772.5 mm/yr** (C_r = 0.80, η_f = 0.90) across **10 ha (100,000 m²)** inert PV/slate roofs → **55,620 m³/yr** (**152 m³/day**).
  - Subterranean RC baffled cistern: **10,000 m³** (3,318 m³ seasonal swing, **6,700 m³** minimum = **44-day** drought reserve).
  - **Grade A** UPW coolant makeup (**≤ 3,265 m³/yr**, <5.9% of yield): Stage 1 Dead-End UF (<0.1 kWh/m³) → Stage 2 MCDI (0.234 kWh/m³, ~85% chemical cut) → Stage 3 Mixed-Bed DI + UV-C LED quartz reactors + BDD/Ti₄O₇ PFAS oxidation (≤ 1.0 μS/cm, 1–18.2 MΩ·cm).
  - **Grade B** purple risers (toilets/laundry), **Grade C** park/garden irrigation, **EN 1717 Type AA/AB** physical air-gap potable separation.
  - Avoided cooling-tower potable water: **157,680–175,200 m³/yr** (midpoint **166,440 m³/yr**).

## 4. Optical Ring, Civic Telemetry & SDN Electro-Thermal Shifting
- **3.0 km NANF Hollow-Core Fibre (HCF) + Co-Packaged Optics (CPO) Ring** interconnecting all 5 vaults:
  - Inter-vault ring hop (1.00 km): **8.16 μs** RTT (±1.2 μs jitter).
  - Subterranean vault local access (0.25 km HCF+CPO): **3.17 μs** local net RTT, **48.2 μs** fixed-fibre E2E, **143.2 μs** wireless E2E (±2.5 μs jitter), vs Regional Cloud (75 km SMF): **3,135 μs** net / **6.34 ms** fibre / **7.64 ms** wireless.
  - **87.34%** local traffic breakout (17.47 / 20.0 Tbps; ring switching **0.87 kW** = **7.7 MWh/yr**; saves **455 MWh_e/yr** WAN power).
  - Civic digital services: telehealth, interactive education, smart-grid fault protection, and real-time building telemetry (autonomous V2X pods omitted).
- **SDN Electro-Thermal Workload Shifting:** Shifts flexible AI compute (85% flexible / 15% pinned) across the 5 vaults in real time — **70.1×** more energy-efficient than pumping hot water + EN 253 pipe loss across the district.

## 5. Financial, Carbon Honesty & Survey KPIs (2045 Real, 30-Yr)
- **Initial CapEx:** **€136.7M** (**€136.66M** = **€57.31M** Public Heat Utility + **€79.35M** DC Operator incl. €15.30M CRU PV/BESS).
- **Case 2 (Whole Project):** **€19.6M/yr** EBITDA (€19.61M = €3.64M util + €15.97M op), **13.7%** IRR, **7.0 yr** simple payback, **+€189M** NPV @ 4% / **+€77M** NPV @ 8% (stress +30% CapEx & 60% util: 4.3% IRR).
- **Case 1 (Public Heat Utility):** **€93/MWh** (**€93.2/MWh** net, €114.5/MWh gross) LCOH @ 4%, **4.2%** IRR, €3.64M/yr EBITDA, +€1.14M NPV @ 4% / −€18.69M @ 8%, **15.8 yr** payback (30% grant: 7.5% IRR, €68/MWh).
- **Household Bill & 30-Yr Societal TCO:** USCI **€536/yr** vs Gas €1,001/yr vs ASHP €1,691/yr; 30-yr TCO **€520M** vs €826M Gas vs €936M ASHP+DC.
- **Carbon Accounting:** Avoided heating CO₂ **7,230–7,270 t/yr** (7,250 midpoint) + Avoided PUE penalty **7,780–14,700 t/yr** (47,742 MWh_e/yr vs PUE 1.56); **Residual DC grid CO₂ = 12,707–24,011 t/yr**; Embodied A1–A4 = 4,628 t (CEM I) / **4,178 t (50% GGBS)** / 3,908 t (LC3).
- **Resident Survey (N = 105 cleaned, 109 raw):** DC comfort **3.20/5.00** (64.4% pos/neutral: 47.1% pos, 17.3% neut); Recycled water **3.87/5.00** (72.8% pos); Top priorities: Cheapest Bill (42.6%) + Reliability (33.0%) = 75.6%; Top concerns: Noise/Vibration (35.1%), Fire (26.6%), Water (26.6%) → mitigated by plaza siting, 11-barrier isolation, and EN 1717 separation.
