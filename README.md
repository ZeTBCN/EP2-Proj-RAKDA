<p align="center">
  <img src="report/Figures/rakda_logo.png" alt="RAKDA Ltd. Logo" width="140" />
</p>

<h1 align="center">RAKDA Ltd. (Group A-10) — 2045 Circular Urban Digital Twin &amp; Technical Report</h1>

<p align="center">
  <strong>USCI: Urban Subterranean Compute Infrastructure — Closed-Loop 10.0 MW Subterranean Data Centre</strong><br />
  Trinity College Dublin · 1E17 Engineering Practice 2 · <em>The Circular City (2045 Design Year · 30-Year Lifecycle 2045–2075)</em>
</p>

<p align="center">
  <a href="https://zetbcn.github.io/EP2-Proj-RAKDA/"><img src="https://img.shields.io/badge/Live%203D%20Digital%20Twin-Launch%20WebGL-0099D8?style=for-the-badge" alt="Launch Live 3D Digital Twin" /></a>
  <a href="docs/SPEC.md"><img src="https://img.shields.io/badge/Engineering%20Spec-Final%20Report-0F2A44?style=for-the-badge" alt="Read Final Report SPEC" /></a>
  <a href="report/RAKDA_Ltd_Report_Draft_3.2.md"><img src="https://img.shields.io/badge/Archive-Draft%203.2%20(MD)-334155?style=for-the-badge" alt="Draft 3.2 Archive" /></a>
</p>

---

## Interactive 3D Photorealistic Engineering Digital Twin

> **Launch directly in your browser:** **[https://zetbcn.github.io/EP2-Proj-RAKDA/](https://zetbcn.github.io/EP2-Proj-RAKDA/)**

An interactive, photorealistic Three.js WebGL2 digital twin modelling the **10.0 MW subterranean data centre (`5 × 2.0 MW` Level −4 plaza vaults)** integrated into a **180 ha, 20,000-resident (7,500-home) 3×3 urban superblock district** in Dublin, reconciled to the **Final Report (27 Nov 2026)**.

| District Superblocks (Dark Mode) | District Superblocks (Light Mode) |
| :---: | :---: |
| ![3D District Overview Dark](assets/sim_preview_overview.png) | ![3D District Overview Light](assets/sim_preview_overview_light.png) |

| Subterranean X-Ray + 5-Colour Pipe Highlights | Realistic Black HDPE EN 253 Pipework |
| :---: | :---: |
| ![3D X-Ray Highlighted Pipes](assets/sim_preview_xray.png) | ![3D Realistic HDPE Pipes](assets/sim_preview_pipes_realistic.png) |

| Exposed Hero Apartment (HIUs &amp; Grade B) | Exposed Hero Passive House (HIU &amp; Grade C) |
| :---: | :---: |
| ![Exposed Hero Apartment](assets/sim_preview_apartment.png) | ![Exposed Hero House](assets/sim_preview_house.png) |

| 3-Stage Grade A UPW &amp; 10,000 m³ Cistern | Level −4 Compute Vault (All 11 Barriers) |
| :---: | :---: |
| ![Water Filtration Plant](assets/sim_preview_filtration.png) | ![Level -4 Compute Vault](assets/sim_preview_vault.png) |

| In-Silicon Microfluidic Die Stack (`50 °C → 80 °C`) | Live 2D SVG Engineering Flow Diagram (`D`) |
| :---: | :---: |
| ![Silicon Microfluidic Die Stack](assets/sim_preview_microchip.png) | ![2D Flow Diagram](assets/sim_preview_diagram2d.png) |

### Highlighted Simulation Capabilities
- **Photorealistic PBR Superblocks &amp; Lighting:** Procedural Dublin brick, sandstone, timber, GGBS concrete formwork, reflective glazing, blue-green roofs, Dublin geology strata (topsoil → boulder clay → Calp limestone → bedrock), dynamic Time-of-Day sky dome, `RoomEnvironment` IBL, soft PCF shadows, ACES Filmic tone mapping, and a **Dark / Light theme toggle**.
- **Exposable Hero Apartment &amp; House:** Toggle front facades open to inspect instant Heat Interface Units (HIUs, `≥60 °C` DHW, zero stored tank), radiant floor loops, purple Grade B toilets/laundry risers, EN 1717 air-gap potable mains, and Grade C irrigation.
- **Realistic vs. Highlighted Pipes &amp; X-Ray:** Defaults to realistic black HDPE-jacketed EN 253 pipes with steel flanges and valve chambers; toggle **Highlight Pipe Colours** (`75–80 °C` amber, `35–45 °C` blue, purple rainwater, cyan Grade A UPW, violet HCF optical ring) and **X-Ray Ground** to trace every conduit.
- **Dedicated Engineering Focus Views (`1–9`):** Instant smooth camera flights to the **Water Filtration Plant**, **11-Barrier Level −4 Compute Vault**, **In-Silicon Microfluidic Die Stack**, **Civic Energy Centre**, **Hero Apartment**, and **Hero House**.
- **Interactive 3D ↔ 2D Flow Diagram (`D`):** Full-viewport animated SVG architecture diagram synchronized to live `physics.js` telemetry; click any subsystem node to return directly to that 3D view.
- **7 Real-Time Stress Scenarios &amp; Deterministic Physics:** Verified by `11/11` automated Node unit tests (`docs/tests/physics.test.mjs`) and `11/11` native C# tests (`RAKDA_EP2_3D_Sim/native/PhysicsTests.exe`).

---

## Core Engineering &amp; Financial KPIs (Final Report — 27 Nov 2026)

| Domain | Parameter | Verified Value (2045 Basis) |
| :--- | :--- | :--- |
| **Urban Masterplan** | District Scale &amp; Superblocks | **180.0 ha** · **20,000 residents** · **7,500 homes** (3,095 bldgs, `83.3 dph`, 60% apts) |
| **Compute &amp; Power** | Subterranean Plant Capacity | **10.0 MW IT** (`5 × 2.0 MW` Level −4 plaza vaults, `25 × 16 × 6 m`) · **PUE `1.015`** |
| **Grid &amp; CRU Compliance** | Behind-the-Meter Assets | **`12 MWp` rooftop PV** (`10,956 MWh/yr`) + **`8 MW / 32 MWh` LFP BESS** + ≥80% CPPAs |
| **Loop 1 — Microfluidics** | `75–80 °C` Primary (`80%`) + `45 °C` (`20%`) | **`9.80 MW_th`** (`85,848 MWh/yr` = **`209.2%`** net coverage; `120%` net in cautious case) |
| **Loop 2 — EN 253 Network** | `30 km` `70/35 °C` Pre-Insulated Pipes | `37,612 MWh/yr` demand · `13.0 W/m` (`9.1%` loss) · `−3 °C` peak `9.91 MW` · `2,500 m³` store + `8 MW` HTHP |
| **Surplus Cascade (3-Tier)** | Summer Surplus (`44,816 MWh/yr`) | Tier 1 Direct Buyers (`€95/MWh`) → Tier 2 `0.4 MW` PFAS-free ORC (`7.2–8.3%`) → Tier 3 Dry Coolers |
| **Loop 3 — Hydrology** | Rainwater &amp; Grade A UPW | `10 ha` inert roofs (`55,620 m³/yr`) · **`10,000 m³`** cistern (`44-day` reserve) · **`158–175k m³/yr`** saved |
| **Optical &amp; SDN Routing** | `3.0 km` Hollow-Core Fibre Ring | **`3.17 μs`** local net RTT · **`48.2 μs`** fixed / **`143.2 μs`** wireless E2E · **`70.1×`** SDN vs pumping |
| **30-Yr Economics (2045–2075)** | Case 2 Whole Project / Case 1 Utility | **€136.7M** CapEx · **13.7% IRR** · `7.0 yr` payback · **€536/yr** home bill (vs €1,001 gas) |
| **Carbon Honesty** | Avoided Heating vs. Residual Grid | **7,230–7,270 t CO₂/yr** avoided heating (`12,707–24,011 t/yr` residual DC grid draw stated) |
| **Resident Survey** | Dublin Survey (`N = 105` valid / `109` raw) | DC comfort **3.20/5** · Recycled water **3.87/5** (`72.8%` pos) · Top concern: Noise (`35.1%`) |

---

## Local Quick Start &amp; Verification

Zero `npm install` or bundler required — runs directly on Node.js (`>= 20`):

```bash
# 1. Run the local 3D Digital Twin server (opens at http://localhost:8170)
node docs/serve.mjs

# 2. Run the deterministic physics & KPI verification suite (11/11 unit tests)
node --test docs/tests/physics.test.mjs

# 3. Run the full Playwright headless WebGL2 E2E & screenshot suite
node docs/tests/e2e.mjs --all --out-dir assets
```

On Windows, you can also double-click `docs/start-sim.bat`.

---

## Team — RAKDA Ltd. (Group A-10)

- **Kostiantyn Yeromin** — CTO &amp; Project Leader · 10.0 MW Power, Microfluidic Cooling, Optical/SDN &amp; Integration
- **Ava O'Dwyer** — COO &amp; Project Manager · Operations, District Heat, Water &amp; Ethics
- **Abdulrahman Alahmari** — CEO · Strategy &amp; Urban Masterplan
- **Rohan O'Sullivan** — Chairman · Presentation Lead, Scope &amp; Stakeholders
- **Darragh Griffin** — CFO · 30-Year Financial Modelling &amp; Lifecycle Economics

*Academic Supervisor: Prof. K. O'Kelly · School of Engineering, Trinity College Dublin*
